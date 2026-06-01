import fs from "fs/promises";
import path from "path";

export async function fileReader(fileName: string) {
  const FilePath = await getFilePath(process.cwd(), fileName);
  if (FilePath) {
    const fileContent = await fs.readFile(FilePath, "utf8");
    return fileContent;
  }
  return "file not found";
}

export async function fileWriter({fileName, data}:{fileName:string,data:string}){
  const filePath= await getFilePath(process.cwd(),fileName);

  if(filePath){
    await fs.writeFile(fileName, data);

    return "File written successfully!";
  }

  return "file not found";
}

console.log("package.json: ", await fileReader("package.json"));

async function getFilePath(dir: string, file: string): Promise<string | null> {
  const files = await fs.readdir(dir, { withFileTypes: true });

  for (const f of files) {
    if (
      (f.isDirectory() && f.name === "node_modules") ||
      (f.isDirectory() && f.name === ".next") ||
      (f.isDirectory() && f.name === "dist") ||
      (f.isDirectory() && f.name === "build")
    )
      continue;

    const fullPath = path.join(dir, f.name);

    if (f.isDirectory()) {
      const found: string | null = await getFilePath(fullPath, file);
      if (found) return found;
    } else if (f.name === file?.trim()) {
      return fullPath;
    }
  }

  return null;
}
