import { useState } from 'react'
import { useAction } from './hooks'
import { ErrorNote } from './kit'

const MAX_PHOTOS = 3
const MAX_SIZE = 5 * 1024 * 1024

/** Photos are made smaller first, because localStorage holds about 5 MB in total. */
async function shrink(file: File) {
  const image = await createImageBitmap(file).catch(() => {
    throw new Error(`${file.name} could not be opened as a photo.`)
  })
  const scale = Math.min(1, 900 / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(image.width * scale)
  canvas.height = Math.round(image.height * scale)
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.75)
}

export function PhotoUpload({ title, hint, photos, onChange }: { title: string; hint: string; photos: string[]; onChange: (photos: string[]) => void }) {
  const { run, busy, error } = useAction()
  const [over, setOver] = useState(false)

  const add = (files: FileList | null) => run(async () => {
    const list = [...(files ?? [])]
    if (photos.length + list.length > MAX_PHOTOS) throw new Error(`You can add up to ${MAX_PHOTOS} photos.`)
    if (list.some((f) => !['image/jpeg', 'image/png'].includes(f.type))) throw new Error('Only JPG and PNG photos can be added.')
    if (list.some((f) => f.size > MAX_SIZE)) throw new Error('Each photo can be up to 5 MB.')
    onChange([...photos, ...(await Promise.all(list.map(shrink)))])
  })

  return (
    <div className="grid gap-3">
      <label
        onDragOver={(e) => { e.preventDefault(); setOver(true) }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files) }}
        className={`grid cursor-pointer gap-1 rounded-xl border border-dashed p-4 has-focus-visible:outline-2 has-focus-visible:outline-navy ${over ? 'border-navy bg-blue' : 'border-[#b9c5d3] bg-white hover:bg-bg'}`}
      >
        <span className="font-semibold">+ {title}</span>
        <span className="text-xs text-muted">{busy ? 'Adding photos…' : hint}</span>
        <input type="file" accept="image/jpeg,image/png" multiple className="sr-only" onChange={(e) => { add(e.target.files); e.target.value = '' }} />
      </label>
      {photos.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {photos.map((src, i) => (
            <li key={i} className="relative">
              <img src={src} alt={`Photo ${i + 1}`} className="size-20 rounded-xl object-cover" />
              <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => onChange(photos.filter((_, j) => j !== i))} className="absolute -top-1.5 -right-1.5 grid size-6 place-items-center rounded-full bg-navy text-white">×</button>
            </li>
          ))}
        </ul>
      )}
      <ErrorNote>{error}</ErrorNote>
    </div>
  )
}
