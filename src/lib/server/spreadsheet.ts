import { inflateRawSync } from "node:zlib";

const decodeXml = (value: string) => value.replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

function unzipEntries(buffer: Buffer) {
  const eocdSignature = 0x06054b50;
  let end = -1;
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65557); i--) {
    if (buffer.readUInt32LE(i) === eocdSignature) { end = i; break; }
  }
  if (end < 0) throw new Error("O arquivo Excel está corrompido ou não é um .xlsx válido.");
  const count = buffer.readUInt16LE(end + 10);
  let cursor = buffer.readUInt32LE(end + 16);
  const files = new Map<string, Buffer>();
  for (let i = 0; i < count; i++) {
    if (buffer.readUInt32LE(cursor) !== 0x02014b50) throw new Error("Não foi possível ler a estrutura do arquivo Excel.");
    const method = buffer.readUInt16LE(cursor + 10);
    const compressedSize = buffer.readUInt32LE(cursor + 20);
    const nameLength = buffer.readUInt16LE(cursor + 28);
    const extraLength = buffer.readUInt16LE(cursor + 30);
    const commentLength = buffer.readUInt16LE(cursor + 32);
    const localOffset = buffer.readUInt32LE(cursor + 42);
    const name = buffer.toString("utf8", cursor + 46, cursor + 46 + nameLength);
    cursor += 46 + nameLength + extraLength + commentLength;
    if (name.endsWith("/")) continue;
    const localNameLength = buffer.readUInt16LE(localOffset + 26);
    const localExtraLength = buffer.readUInt16LE(localOffset + 28);
    const start = localOffset + 30 + localNameLength + localExtraLength;
    const compressed = buffer.subarray(start, start + compressedSize);
    const contents = method === 0 ? Buffer.from(compressed) : method === 8 ? inflateRawSync(compressed) : null;
    if (contents) files.set(name, contents);
  }
  return files;
}

function parseXlsx(buffer: Buffer): string[][] {
  const files = unzipEntries(buffer);
  const stringsXml = files.get("xl/sharedStrings.xml")?.toString("utf8") || "";
  const sharedStrings = [...stringsXml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map(([, item]) =>
    [...item.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(([, text]) => decodeXml(text)).join("")
  );
  const workbook = files.get("xl/workbook.xml")?.toString("utf8") || "";
  const rels = files.get("xl/_rels/workbook.xml.rels")?.toString("utf8") || "";
  const firstSheet = workbook.match(/<sheet\b[^>]*r:id="([^"]+)"/)?.[1];
  const target = firstSheet ? rels.match(new RegExp(`<Relationship\\b(?=[^>]*Id="${firstSheet}")(?=[^>]*Target="([^"]+)")[^>]*/?>`))?.[1] : undefined;
  const sheetPath = target ? `xl/${target.replace(/^\//, "").replace(/^xl\//, "")}` : "xl/worksheets/sheet1.xml";
  const sheet = files.get(sheetPath)?.toString("utf8");
  if (!sheet) throw new Error("A primeira aba da planilha não foi encontrada.");

  const rows: string[][] = [];
  for (const [, rowXml] of sheet.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const row: string[] = [];
    for (const [, attributes, content] of rowXml.matchAll(/<c\b([^>]*)>([\s\S]*?)<\/c>/g)) {
      const address = attributes.match(/\br="([A-Z]+)\d+"/i)?.[1] || "A";
      const col = [...address.toUpperCase()].reduce((n, char) => n * 26 + char.charCodeAt(0) - 64, 0) - 1;
      while (row.length <= col) row.push("");
      const kind = attributes.match(/\bt="([^"]+)"/)?.[1];
      const value = content.match(/<v>([\s\S]*?)<\/v>/)?.[1];
      const inline = [...content.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(([, text]) => decodeXml(text)).join("");
      row[col] = kind === "s" ? sharedStrings[Number(value)] || "" : kind === "inlineStr" ? inline : decodeXml(value || inline || "");
    }
    rows.push(row);
  }
  return rows;
}

function parseCsv(text: string): string[][] {
  const sample = text.slice(0, 4000);
  const delimiter = (sample.match(/;/g)?.length || 0) > (sample.match(/,/g)?.length || 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"' && quoted && text[i + 1] === '"') { field += '"'; i++; }
    else if (char === '"') quoted = !quoted;
    else if (char === delimiter && !quoted) { row.push(field); field = ""; }
    else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && text[i + 1] === "\n") i++;
      row.push(field); if (row.some(value => value.trim())) rows.push(row); row = []; field = "";
    } else field += char;
  }
  row.push(field); if (row.some(value => value.trim())) rows.push(row);
  return rows;
}

const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
const aliases: Record<string, string[]> = {
  codigo: ["codigo", "cod", "idimovel", "referencia", "ref"],
  titulo: ["titulo", "imovel", "nomeimovel", "nome"],
  modalidade: ["modalidade", "finalidade", "tipo", "negocio"],
  valor: ["valor", "preco", "aluguel", "precovenda"],
  descricao: ["descricao", "detalhes", "observacoes"],
  bairro: ["bairro"], cidade: ["cidade", "municipio"],
  endereco: ["endereco", "logradouro"], quartos: ["quartos", "dormitorios"],
  banheiros: ["banheiros"], vagas: ["vagas", "garagem"], fotos: ["fotos", "imagens", "urls"],
};

function parseNumber(value: string): number {
  const cleaned = value.replace(/[^\d,.-]/g, "");
  const normalized = cleaned.includes(",") ? cleaned.replace(/\./g, "").replace(",", ".") : cleaned;
  const result = Number(normalized);
  return Number.isFinite(result) ? result : 0;
}

export function parsePropertySpreadsheet(buffer: Buffer, filename: string) {
  const extension = filename.toLowerCase().split(".").pop();
  const rows = extension === "xlsx" ? parseXlsx(buffer) : parseCsv(buffer.toString("utf8").replace(/^\uFEFF/, ""));
  if (rows.length < 2) throw new Error("A planilha precisa ter uma linha de cabeçalhos e pelo menos um imóvel.");
  const headers = rows[0].map(value => normalize(String(value || "")));
  const columns = Object.fromEntries(Object.entries(aliases).map(([key, names]) => [key, headers.findIndex(header => names.includes(header))])) as Record<string, number>;
  for (const required of ["codigo", "titulo", "modalidade", "valor"]) {
    if (columns[required] < 0) throw new Error(`A planilha precisa conter a coluna ${required}. Baixe o modelo para ver os nomes aceitos.`);
  }
  const properties = new Map<string, Record<string, unknown>>();
  for (const row of rows.slice(1)) {
    const value = (key: string) => columns[key] >= 0 ? String(row[columns[key]] || "").trim() : "";
    const codigo = value("codigo");
    const titulo = value("titulo");
    if (!codigo || !titulo) continue;
    const rawMode = normalize(value("modalidade"));
    const modalidade = rawMode.includes("tempor") ? "Temporada" : rawMode.includes("mens") || rawMode.includes("alug") ? "Mensal" : "Venda";
    const fotos = value("fotos").split(/[;,|\n]/).map(url => url.trim()).filter(Boolean);
    properties.set(codigo, {
      codigo, titulo, modalidade, valor: parseNumber(value("valor")),
      descricao: value("descricao") || null, bairro: value("bairro") || null,
      cidade: value("cidade") || null, endereco: value("endereco") || null,
      quartos: value("quartos") ? Math.round(parseNumber(value("quartos"))) : null,
      banheiros: value("banheiros") ? Math.round(parseNumber(value("banheiros"))) : null,
      vagas: value("vagas") ? Math.round(parseNumber(value("vagas"))) : null,
      fotos,
    });
  }
  if (!properties.size) throw new Error("Nenhum imóvel válido encontrado. Confira os códigos e títulos.");
  if (properties.size > 500) throw new Error("O limite é de 500 imóveis por arquivo.");
  return [...properties.values()];
}
