'use client'

import { useRef, useState } from 'react'
import { useAuth } from '@/components/Auth/AuthProvider'
import { ImageIcon, XIcon } from '@/components/icons'

interface CreatePostProps {
  onPostCreated: () => void
}

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const MAX_SIZE = 5 * 1024 * 1024

export function CreatePost({ onPostCreated }: CreatePostProps) {
  const { profile } = useAuth()
  const [content, setContent] = useState('')
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  function handleImageSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Invalid file type. Allowed: JPEG, PNG, WebP, GIF')
      return
    }
    if (file.size > MAX_SIZE) {
      setError('Image must be under 5MB')
      return
    }

    setImageFile(file)
    setImagePreview(URL.createObjectURL(file))
    setError(null)
  }

  function clearImage() {
    setImageFile(null)
    setImagePreview(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!content.trim() && !imageFile) return

    setIsSubmitting(true)
    setError(null)

    try {
      let imageUrl: string | null = null

      if (imageFile) {
        const formData = new FormData()
        formData.append('file', imageFile)
        formData.append('bucket', 'post-images')

        const uploadRes = await fetch('/api/upload', { method: 'POST', body: formData })
        const uploadData = await uploadRes.json()
        if (!uploadRes.ok || !uploadData.success) {
          throw new Error(uploadData.error || 'Image upload failed. Please try again.')
        }
        imageUrl = uploadData.data.url
      }

      const res = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, image_url: imageUrl }),
      })

      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to create post')

      setContent('')
      clearImage()
      onPostCreated()
    } catch (err) {
      setError(
        err instanceof Error && err.message !== 'Failed to fetch'
          ? err.message
          : 'Something went wrong. Please check your connection and try again.'
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const initials =
    profile?.display_name?.[0] || profile?.username?.[0] || '?'

  return (
    <form onSubmit={handleSubmit} className="card space-y-3 p-4">
      <div className="flex gap-3">
        <span
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#26221b] font-display text-sm font-semibold text-[#d9a441]"
        >
          {initials.toUpperCase()}
        </span>
        <label htmlFor="create-post-content" className="sr-only">
          Write a post
        </label>
        <textarea
          id="create-post-content"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Share a thought..."
          rows={3}
          maxLength={2000}
          className="flex-1 resize-none bg-transparent text-sm text-[#e9e6df] placeholder-[#6f695e] focus:outline-none md:text-[15px]"
        />
      </div>

      {imagePreview && (
        <div className="relative overflow-hidden rounded-md border border-[#2b2823]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imagePreview} alt="Selected image preview" className="max-h-80 w-full object-cover" />
          <button
            type="button"
            onClick={clearImage}
            aria-label="Remove selected image"
            className="absolute right-2 top-2 rounded-full bg-black/70 p-1.5 text-white"
          >
            <XIcon size={14} />
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-[#c96f5e]">
          {error}
        </p>
      )}

      <div className="flex items-center justify-between border-t border-[#2b2823] pt-3">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center gap-2 text-sm text-[#8b8577] transition-colors hover:text-[#e9e6df]"
        >
          <ImageIcon size={18} />
          Photo
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          onChange={handleImageSelect}
          className="hidden"
          aria-hidden="true"
          tabIndex={-1}
        />
        <span aria-live="polite" className="text-xs text-[#6f695e]">
          {content.length}/2000
        </span>
        <button
          type="submit"
          disabled={isSubmitting || (!content.trim() && !imageFile)}
          className="btn-primary !px-5 !py-2"
        >
          {isSubmitting ? <span className="spinner h-4 w-4" /> : 'Post'}
        </button>
      </div>
    </form>
  )
}
