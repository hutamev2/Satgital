const models: [string, number][] = [
  ["iPhone 14 128 GB",22500],["iPhone 14 256 GB",24900],["iPhone 14 Pro 128 GB",31500],
  ["iPhone 14 Pro Max 256 GB",37500],["iPhone 13 128 GB",19400],["iPhone 13 mini 128 GB",17200],
  ["iPhone 12 64 GB",14300],["iPhone 11 128 GB",11700],["iPhone 15 128 GB",29500],
  ["iPhone 15 Pro 256 GB",42100],["iPhone 16 128 GB",39600],
  ["Samsung Galaxy A54 5G 128 GB",10900],["Samsung Galaxy S21 FE 128 GB",11600],
  ["Samsung Galaxy S23 256 GB",20600],["Samsung Galaxy S24 256 GB",26500],
  ["Redmi Note 12 128 GB",7200],["MacBook Air M1 8 GB 256 GB",21800],
  ["Lenovo ThinkPad T480 i5 16 GB",8900],["Dell Latitude 5420 i5 16 GB",12200],
  ["Asus VivoBook 15 Ryzen 5",14900]
];
const variants = [
  ["Yeni gibi","Kutulu","Kısa süre kullanıldı. Kutu ve şarj kablosu yanında."],
  ["Yeni gibi","Yedek cihaz","Yedek olarak tutuldu. Kasada belirgin iz yok."],
  ["Yeni gibi","Faturalı","Faturası mevcut. Orijinal kutusuyla teslim edilecek."],
  ["Çok iyi","İlk sahibinden","Günlük kullanıldı. Kenarında küçük bir iz var."],
  ["Çok iyi","Kablolu","Şarj kablosu dahil. Ekranda görünür çizik yok."],
  ["Çok iyi","Temiz kullanılmış","Taşıma çantasında saklandı. Kutu mevcut değil."],
  ["İyi","Kozmetik izli","Kasada ince çizikler mevcut. İşlevleri çalışıyor."],
  ["İyi","Kutusu yok","Köşelerde kullanım izleri bulunuyor. Elden teslim."],
  ["İyi","Cihaz değişikliği","Üst modele geçtiğim için satıyorum. Ekranda kılcal çizikler var."],
  ["Kullanılmış","Sadece cihaz","Şarj kablosu yok. Pil performansı azaldı."],
  ["Kullanılmış","Pil değişimi gerekli","Pil kısa sürede bitiyor. Kasada çizikler var."],
  ["Kullanılmış","Ekran kusurlu","Ekranın kenarında çatlak var. Yerinde inceleyebilirsiniz."]
];
const cities = ["Batman","Ankara","İstanbul","İzmir","Bursa","Antalya","Mersin","Diyarbakır","Konya","Eskişehir","Samsun","Adana"];
export const examples = models.flatMap(([model,base],i)=>variants.map(([condition,label,description],j)=>({
  model,condition,description,title: model+" · "+label,city:cities[(i+j)%cities.length],
  image:/MacBook|ThinkPad|Latitude|VivoBook/.test(model)?"laptop":"phone",
  price:Math.round(base*[1.13,1.1,1.08,1.05,1.03,1.01,.99,.96,.93,.83,.78,.7][j]/100)*100
})));

export function matches(title:string,query:string) {
  const clean = (s:string)=>s.toLowerCase().replace(/ı/g,"i").replace(/[^a-z0-9]/g,"");
  const key=clean(query);
  return key.length>=6 && clean(title).includes(key) &&
    ["pro","max","mini","plus","ultra","fe"].every(v=>clean(title).includes(v)===key.includes(v));
}

export function estimate(rows:{price:number;condition:string}[],condition:string) {
  const same=rows.filter(row=>row.condition===condition);
  const prices=(same.length>=3?same:rows).map(row=>Number(row.price)).sort((a,b)=>a-b);
  const mid=Math.floor(prices.length/2);
  return {suggested_price:prices.length?(prices[mid]+prices[Math.floor((prices.length-1)/2)])/2:null,
    sample_count:prices.length,matched_condition:same.length>=3};
}
