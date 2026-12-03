import { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { Upload, Link, X, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { StorageImage } from "@/components/StorageImage";

export function PhotoUpload({ photos, onChange }: { photos: string[]; onChange: (photos: string[]) => void }) {
  const [newUrl, setNewUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const addUrl = () => { if (newUrl && !photos.includes(newUrl)) { onChange([...photos, newUrl]); setNewUrl(''); } };
  const removePhoto = (index: number) => onChange(photos.filter((_, i) => i !== index));

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    const newPhotos: string[] = [];
    try {
      for (const file of Array.from(files)) {
        const fileExt = file.name.split('.').pop();
        const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
        const { error } = await supabase.storage.from('tip-photos').upload(fileName, file);
        if (error) throw error;
        const { data: urlData } = supabase.storage.from('tip-photos').getPublicUrl(fileName);
        newPhotos.push(urlData.publicUrl);
      }
      onChange([...photos, ...newPhotos]);
      toast.success(`${newPhotos.length} foto(s) enviada(s)!`);
    } catch { toast.error('Erro ao enviar foto'); } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-3">
      {photos.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {photos.map((url, i) => (
            <div key={i} className="relative group">
              <StorageImage src={url} alt="" className="h-20 w-20 object-cover rounded-lg border border-border" />
              <button type="button" onClick={() => removePhoto(i)} className="absolute -top-2 -right-2 bg-destructive text-destructive-foreground rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity shadow-md"><X className="h-3 w-3" /></button>
            </div>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <input ref={fileInputRef} type="file" accept="image/*" multiple onChange={handleFileUpload} className="hidden" />
        <Button type="button" variant="outline" size="sm" onClick={() => fileInputRef.current?.click()} disabled={uploading} className="gap-1">
          {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}Upload
        </Button>
        <div className="flex-1 flex gap-2">
          <Input value={newUrl} onChange={e => setNewUrl(e.target.value)} placeholder="Ou cole uma URL" className="flex-1" onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addUrl())} />
          <Button type="button" variant="outline" size="icon" onClick={addUrl}><Link className="h-4 w-4" /></Button>
        </div>
      </div>
    </div>
  );
}
