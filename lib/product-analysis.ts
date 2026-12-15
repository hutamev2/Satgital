const classes: [RegExp,string][] = [
  [/cellular telephone|cell phone|mobile phone|hand-held computer|ipod/i,"İkinci El Cep Telefonu"],
  [/notebook|laptop/i,"Dizüstü Bilgisayar"],
  [/desktop computer/i,"Masaüstü Bilgisayar"],
  [/monitor|screen, crt/i,"Monitör"],
  [/joystick|gamepad/i,"Oyuncu Ekipmanları"],
  [/running shoe|sandal|sneaker|clog|loafer/i,"Ayakkabı"],
  [/backpack|purse|mailbag/i,"Çanta"],
  [/couch|sofa|rocking chair/i,"Koltuk & Oturma Grubu"],
  [/dining table|folding chair/i,"Masa & Sandalye"],
  [/refrigerator|washer, automatic/i,"Beyaz Eşya"],
  [/guitar|piano|violin|drum,|saxophone/i,"Müzik Aletleri"],
  [/sports car|convertible|limousine|minivan|station wagon/i,"Otomobil"],
  [/motor scooter|moped/i,"Motosiklet"],
];

async function load() {
  const { env, pipeline } = await import("@huggingface/transformers");
  env.allowLocalModels = false;
  if (env.backends.onnx.wasm) env.backends.onnx.wasm.numThreads = 1;
  return pipeline("image-classification","Xenova/resnet-18",{ device:"wasm", dtype:"q8" });
}
let model: ReturnType<typeof load> | undefined;

export async function classify(url: string) {
  model ??= load().catch(error => { model = undefined; throw error; });
  const predict = await model;
  const results = await predict(url,{top_k:3});
  for (const item of results.flat()) {
    if (item.score < .12) continue;
    const category = classes.find(([pattern]) => pattern.test(item.label));
    if (category) return category[1];
  }
  return "";
}

export async function readModel(file: File) {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng");
  try {
    const {data} = await worker.recognize(file);
    const text = data.text.replace(/\s+/g," ")
      .replace(/\b(iphone\s*1\d)(?=(?:32|64|128|256|512|1024)\s*GB\b)/gi, "$1 ");
    const match = text.match(/\b(?:iphone\s*(?:1[0-9]|[678X]|SE)(?:\s*(?:pro\s*max|pro|plus|mini|max|XR|S))?|(?:samsung\s*)?galaxy\s*[ASMZ]\s*\d{1,3}(?:\s*(?:ultra|plus|FE))?|(?:xiaomi\s*)?redmi\s*(?:note\s*)?\d{1,2}(?:\s*pro)?|macbook\s*(?:air|pro)?(?:\s*M\d)?|ipad(?:\s*(?:air|pro|mini))?|playstation\s*[345]|xbox\s*(?:series\s*[sx]|one))\b/i)?.[0] ?? "";
    const size = text.match(/\b(?:32|64|128|256|512|1024)\s*GB\b/i)?.[0];
    return [match,match && size].filter(Boolean).join(" ");
  } finally { await worker.terminate(); }
}

export function inferCategory(name:string) {
  if (/iphone|galaxy\s*[asmz]|redmi/i.test(name)) return "İkinci El Cep Telefonu";
  if (/macbook/i.test(name)) return "Dizüstü Bilgisayar";
  if (/ipad/i.test(name)) return "Tablet";
  if (/xbox|playstation/i.test(name)) return "Oyun Konsolu";
  return "";
}
