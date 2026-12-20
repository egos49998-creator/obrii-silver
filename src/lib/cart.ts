import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { getProduct } from '../data/products'

export interface CartItem {
  key: string // `${id}|${size ?? ''}`
  id: string
  size?: number
  qty: number
}

interface CartState {
  items: CartItem[]
  open: boolean
  /** increments on every add — CartButton listens to make the counter bounce */
  bump: number
  add: (id: string, size?: number, qty?: number) => void
  remove: (key: string) => void
  setQty: (key: string, qty: number) => void
  clear: () => void
  setOpen: (open: boolean) => void
}

export const MAX_QTY = 9

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      open: false,
      bump: 0,
      add: (id, size, qty = 1) =>
        set((s) => {
          const key = `${id}|${size ?? ''}`
          const exists = s.items.find((i) => i.key === key)
          const items = exists
            ? s.items.map((i) => (i.key === key ? { ...i, qty: Math.min(MAX_QTY, i.qty + qty) } : i))
            : [...s.items, { key, id, size, qty: Math.min(MAX_QTY, qty) }]
          return { items, bump: s.bump + 1 }
        }),
      remove: (key) => set((s) => ({ items: s.items.filter((i) => i.key !== key) })),
      setQty: (key, qty) =>
        set((s) => ({
          items: qty <= 0 ? s.items.filter((i) => i.key !== key) : s.items.map((i) => (i.key === key ? { ...i, qty: Math.min(MAX_QTY, qty) } : i)),
        })),
      clear: () => set({ items: [] }),
      setOpen: (open) => set({ open }),
    }),
    {
      name: 'obrii-cart',
      partialize: (s) => ({ items: s.items }),
      // drop items whose product no longer exists
      merge: (persisted, current) => {
        const p = persisted as Partial<CartState> | undefined
        // also normalise hand-edited / older entries (missing key, odd qty) so the drawer never renders unkeyed lines
        const items = (Array.isArray(p?.items) ? p.items : [])
          .filter((i) => i && !!getProduct(i.id))
          .map((i) => ({ ...i, key: `${i.id}|${i.size ?? ''}`, qty: Math.max(1, Math.min(MAX_QTY, Math.round(Number(i.qty) || 1))) }))
          .filter((i, idx, all) => all.findIndex((j) => j.key === i.key) === idx)
        return { ...current, items }
      },
    },
  ),
)

export const useCartCount = () => useCart((s) => s.items.reduce((n, i) => n + i.qty, 0))
export const useCartTotal = () =>
  useCart((s) => s.items.reduce((sum, i) => sum + (getProduct(i.id)?.price ?? 0) * i.qty, 0))
