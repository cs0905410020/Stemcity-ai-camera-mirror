import type { ClothingItem, GarmentConfiguration } from '@/types/clothing';
import { COLORS } from '@/types/clothing';
import { assetUrl } from '@/services/clothing';
import type { GarmentTransform } from '@/utils/garment-transform';

export function paintPattern(ctx: CanvasRenderingContext2D, pattern: string, size: number) {
  ctx.strokeStyle = '#ffffff45'; ctx.fillStyle = '#ffffff40'; ctx.lineWidth = 3;
  if (pattern === 'Stripes' || pattern === 'Checks') for (let x = 0; x < size; x += 30) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, size); ctx.stroke(); }
  if (pattern === 'Checks') for (let y = 0; y < size; y += 30) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(size, y); ctx.stroke(); }
  if (pattern === 'Dotted') for (let x = 12; x < size; x += 32) for (let y = 12; y < size; y += 32) { ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill(); }
  if (pattern === 'Printed') for (let x = 10; x < size; x += 60) for (let y = 10; y < size; y += 60) { ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4); ctx.fillRect(-6, -6, 12, 12); ctx.restore(); }
}

export class GarmentRenderer {
  private images = new Map<string, Promise<HTMLImageElement>>();
  private textures = new Map<string, HTMLCanvasElement>();
  private disposed = false;
  async prepareTinted(path:string,color:string,maskPath=''):Promise<HTMLCanvasElement>{
    const key=`asset:${path}:${color}:${maskPath}`;
    const cached=this.textures.get(key);if(cached)return cached;
    const image=await this.load(path);if(this.disposed)throw new Error('Renderer disposed');
    if(image.naturalWidth>2048||image.naturalHeight>2048)throw new Error('Asset exceeds 2048px limit');
    const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
    const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Canvas unavailable');
    ctx.fillStyle=color;ctx.fillRect(0,0,canvas.width,canvas.height);ctx.globalCompositeOperation='multiply';ctx.drawImage(image,0,0);
    ctx.globalCompositeOperation='destination-in';ctx.drawImage(image,0,0);ctx.globalCompositeOperation='source-over';
    if(maskPath){
      const mask=await this.load(maskPath),mc=document.createElement('canvas');mc.width=canvas.width;mc.height=canvas.height;
      const m=mc.getContext('2d');if(!m)throw new Error('Mask unavailable');m.drawImage(mask,0,0,mc.width,mc.height);
      const pixels=m.getImageData(0,0,mc.width,mc.height);for(let i=0;i<pixels.data.length;i+=4)pixels.data[i+3]=pixels.data[i];m.putImageData(pixels,0,0);
      ctx.globalCompositeOperation='destination-in';ctx.drawImage(mc,0,0);ctx.globalCompositeOperation='destination-over';ctx.drawImage(image,0,0);ctx.globalCompositeOperation='source-over';
    }
    this.textures.set(key,canvas);while(this.textures.size>24)this.textures.delete(this.textures.keys().next().value!);
    return canvas;
  }
  load(path: string): Promise<HTMLImageElement> {
    const cached = this.images.get(path);
    if (cached) return cached;
    const result = new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image(); image.crossOrigin = 'anonymous';
      image.onload = () => { if (this.disposed) reject(new Error('Renderer disposed')); else resolve(image); };
      image.onerror = () => { this.images.delete(path); reject(new Error('Could not load garment asset. Check the backend and asset paths.')); };
      image.src = assetUrl(path);
    });
    this.images.set(path, result);
    if (this.images.size > 12) this.images.delete(this.images.keys().next().value!);
    return result;
  }
  async prepare(item: ClothingItem, config: GarmentConfiguration): Promise<HTMLCanvasElement> {
    const key = `${item.id}:${config.color}:${config.pattern}`;
    const cached = this.textures.get(key);
    if (cached) { this.textures.delete(key); this.textures.set(key, cached); return cached; }
    const [image, mask] = await Promise.all([this.load(item.asset_path), this.load(item.mask_path)]);
    if (this.disposed) throw new Error('Renderer disposed');
    const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
    const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Canvas rendering is unavailable');
    // Start with color and pattern, then multiply the original luminance/detail.
    ctx.fillStyle = COLORS[config.color] ?? COLORS.White; ctx.fillRect(0, 0, canvas.width, canvas.height);
    paintPattern(ctx, config.pattern, canvas.width);
    ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(image, 0, 0);
    ctx.globalCompositeOperation = 'destination-in'; ctx.drawImage(image, 0, 0);
    // The dedicated grayscale mask limits the recolorable silhouette.
    const maskCanvas = document.createElement('canvas'); maskCanvas.width = canvas.width; maskCanvas.height = canvas.height;
    const mc = maskCanvas.getContext('2d'); if (!mc) throw new Error('Canvas rendering is unavailable');
    mc.drawImage(mask, 0, 0, canvas.width, canvas.height);
    const pixels = mc.getImageData(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < pixels.data.length; i += 4) pixels.data[i + 3] = pixels.data[i];
    mc.putImageData(pixels, 0, 0); ctx.drawImage(maskCanvas, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    this.textures.set(key, canvas);
    while (this.textures.size > 12) this.textures.delete(this.textures.keys().next().value!);
    return canvas;
  }
  draw(ctx: CanvasRenderingContext2D, texture: HTMLCanvasElement, transform: GarmentTransform, width: number) {
    ctx.save(); ctx.translate(width, 0); ctx.scale(-1, 1);
    const { a, b, c, d, e, f } = transform;
    ctx.transform(a, b, c, d, e, f); ctx.drawImage(texture, 0, 0, 1, 1); ctx.restore();
  }
  dispose() { this.disposed = true; this.images.clear(); this.textures.clear(); }
}
