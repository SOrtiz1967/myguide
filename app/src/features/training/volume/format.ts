const decimal = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 })
const percent = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0, style: 'percent' })

/** 12 → '12', 7,5 → '7,5'. */
export const formatSets = (value: number): string => decimal.format(value)
export const formatPercent = (fraction: number): string => percent.format(Math.abs(fraction))
