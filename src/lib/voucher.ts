import { cents, formatAmount, formatHours } from './money.ts'
import { calculateQuote, quoteError } from './pricing.ts'
import type { AppState } from './types.ts'

export interface InvoiceFields {
  invoiceNo: string
  createdAt: string
  customerName: string
  customerPhone: string
  productName: string
  notes: string
  paid: number
  showSpecs: boolean
  kind: 'INVOICE' | 'VOUCHER'
}

interface Line {
  label: string
  qty: string
  amount: number
  sub?: string
}

// Explicitly select public values. The renderer never receives shop rates or profit.
export function buildInvoice(state: AppState, fields: InvoiceFields) {
  const d = state.draft
  const b = calculateQuote(d, state)
  const error = quoteError(state, b)
  if (error) throw new Error(error)
  if (!fields.invoiceNo.trim()) throw new Error('Enter a document number.')
  const paid = cents(fields.paid)
  if (!Number.isFinite(paid) || paid < 0 || paid > b.total)
    throw new Error('Amount paid must be between zero and the client price.')
  const lines: Line[] = []
  if (!d.designOnly) {
    const material = state.filaments.find((f) => f.id === d.filamentId)
    lines.push({
      label: fields.productName.trim() || '3D printed part',
      qty: String(d.quantity),
      amount: cents(b.materialCost + b.operationCost),
      sub: fields.showSpecs
        ? [material?.name, formatAmount(b.totalGrams) + ' g', formatHours(b.machineHours)].join(' · ')
        : '',
    })
  }
  if (d.cad)
    lines.push({
      label: (d.designOnly && fields.productName.trim()) || 'CAD design',
      qty: '1',
      amount: b.cadFee,
      sub: d.cad.name,
    })
  for (const a of b.addons) lines.push({ label: a.name, qty: String(a.qty), amount: a.fee })
  if (b.extraFee) lines.push({ label: 'Extra charge', qty: '', amount: b.extraFee })
  if (b.minimumChargeDelta)
    lines.push({ label: 'Minimum charge adjustment', qty: '', amount: b.minimumChargeDelta })
  if (b.roundingDelta) lines.push({ label: 'Rounding', qty: '', amount: b.roundingDelta })
  if (b.deliveryFee) lines.push({ label: 'Delivery', qty: '', amount: b.deliveryFee })
  const date = new Date(fields.createdAt).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
  return {
    studio: state.studio,
    unit: state.unit,
    kind: fields.kind,
    invoiceNo: fields.invoiceNo.trim(),
    date,
    customerName: fields.customerName.trim(),
    customerPhone: fields.customerPhone.trim(),
    notes: fields.notes.trim(),
    lines,
    total: b.total,
    paid,
    balance: cents(b.total - paid),
  }
}
type InvoiceDocument = ReturnType<typeof buildInvoice>

export function downloadPng(url: string, number: string) {
  const slug = number
    .trim()
    .replace(/[^a-zA-Z0-9\u1000-\u109f_-]+/g, '-')
    .slice(0, 48)
  const link = document.createElement('a')
  link.href = url
  link.download = 'PolyCrafy-' + slug + '.png'
  document.body.appendChild(link)
  link.click()
  link.remove()
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

function wrap(ctx: CanvasRenderingContext2D, value: string, width: number) {
  const segmenter =
    typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('my', { granularity: 'grapheme' }) : null
  return value.split(/\r?\n/).flatMap((paragraph) => {
    const rows: string[] = []
    let current = ''
    for (const word of paragraph.split(/(\s+)/).filter(Boolean)) {
      if (ctx.measureText(current + word).width <= width) {
        current += word
        continue
      }
      if (current.trim()) rows.push(current.trim())
      current = ''
      if (!word.trim()) continue
      const units = segmenter ? Array.from(segmenter.segment(word), (s) => s.segment) : Array.from(word)
      for (const part of units) {
        if (current && ctx.measureText(current + part).width > width) {
          rows.push(current)
          current = ''
        }
        current += part
      }
    }
    if (current.trim()) rows.push(current.trim())
    return rows
  })
}

export function renderVoucherDataUrl(doc: InvoiceDocument): string {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('PNG preview unavailable on this device.')
  const ink = '#23241f',
    muted = '#64615a',
    accent = '#885b29',
    divider = '#e7e4dc'
  const { studio, unit, kind } = doc
  const width = 680
  // The same pass measures the receipt and then paints at the final scale.
  function layout(c: CanvasRenderingContext2D, paint: boolean) {
    let y = 56
    function text(
      value: string,
      x: number,
      top: number,
      space: number,
      size = 15,
      weight = 500,
      color = ink,
      align: CanvasTextAlign = 'left',
    ) {
      c.font = weight + ' ' + size + 'px -apple-system, BlinkMacSystemFont, "Myanmar Text", sans-serif'
      c.textAlign = align
      c.textBaseline = 'top'
      c.fillStyle = color
      const lines = wrap(c, value, space)
      const lineHeight = Math.ceil(size * 1.8)
      if (paint) lines.forEach((line, index) => c.fillText(line, x, top + lineHeight * index, space))
      return lines.length * lineHeight
    }
    const rule = () => {
      if (paint) {
        c.fillStyle = divider
        c.fillRect(56, y, 568, 1)
      }
    }
    y += Math.max(
      text(studio.name.trim() || 'PolyCrafy', 56, y, 386, 23, 750),
      text(kind, 624, y + 5, 170, 14, 700, accent, 'right'),
    )
    y +=
      Math.max(
        text(studio.contact, 56, y, 280, 13, 400, muted),
        text([doc.invoiceNo, doc.date].filter(Boolean).join(' · '), 624, y, 268, 13, 500, muted, 'right'),
      ) + 14
    rule()
    y += 17
    const customer = [doc.customerName, doc.customerPhone].filter(Boolean).join(' · ')
    if (customer) {
      y += text('CUSTOMER', 56, y, 568, 12, 600, muted)
      y += text(customer, 56, y, 568, 16, 600) + 15
    }
    function row(name: string, qty: string, amount: string, sub = '', header = false) {
      const size = header ? 12 : 16
      const color = header ? muted : ink
      const left = text(name, 56, y, 315, size, 600, color)
      const desc = text(sub, 56, y + left, 315, 13, 400, muted)
      y +=
        Math.max(
          left + desc,
          text(qty, 438, y, 55, size, 500, color, 'right'),
          text(amount, 624, y, 172, size, 650, color, 'right'),
        ) + 10
      rule()
      y += 13
    }
    row('ITEM', 'QTY', 'AMOUNT (' + unit + ')', '', true)
    for (const item of doc.lines) row(item.label, item.qty, formatAmount(item.amount), item.sub)
    if (doc.paid) {
      row('Total', '', formatAmount(doc.total))
      row('Amount paid', '', formatAmount(-doc.paid))
    }
    y += 6
    if (paint) {
      c.fillStyle = '#f4ebdc'
      drawRoundedRect(c, 56, y, 568, 76, 12)
      c.fill()
    }
    text(
      doc.balance === 0 ? 'PAID IN FULL' : doc.paid ? 'BALANCE DUE' : 'TOTAL DUE',
      72,
      y + 27,
      160,
      14,
      650,
      accent,
    )
    const amount = formatAmount(doc.balance) + ' ' + unit
    text(amount, 608, y + 22, 356, amount.length > 20 ? 16 : 24, 750, ink, 'right')
    y += 96
    const notes = doc.notes
    if (notes) {
      y += text('NOTES', 56, y, 568, 12, 600, muted)
      y += text(notes, 56, y, 568, 15, 400) + 18
    }
    rule()
    y += 17
    y += text(studio.footer || '', 340, y, 568, 14, 500, muted, 'center')
    return y + 52
  }
  const height = layout(ctx, false)
  const scale = Math.min(2.5, 8192 / height, Math.sqrt(15000000 / (height * width)))
  if (scale < 1) throw new Error('Invoice too long. Shorten notes or combine add-ons.')
  canvas.width = Math.ceil(width * scale)
  canvas.height = Math.ceil(height * scale)
  ctx.scale(scale, scale)
  ctx.fillStyle = '#edeae2'
  ctx.fillRect(0, 0, width, height)
  drawRoundedRect(ctx, 22, 22, width - 44, height - 44, 18)
  ctx.fillStyle = '#fffefa'
  ctx.fill()
  layout(ctx, true)
  const url = canvas.toDataURL('image/png')
  if (!url.startsWith('data:image/png;')) throw new Error('Could not prepare PNG. Try a shorter invoice.')
  return url
}
