/**
 * Lee el texto de talles de una publicación ("Talles 85 al 100", "Talles M/L y XL/2XL",
 * "T36-42 | talle único…", "Talles S al 4XL") y devuelve las opciones para elegir.
 * Si la columna de talle está vacía, busca en la descripción una línea que hable de talles.
 * Devuelve [] cuando no entiende el texto: en ese caso la ficha deja escribir el talle a mano.
 */

const LETRAS = ['XXS', 'XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL', '6XL']
const ALIAS: Record<string, string> = { XXL: '2XL', XXXL: '3XL', XXXXL: '4XL', P: 'S', G: 'L', GG: 'XL' }
const letra = (x: string) => {
    const u = x.trim().toUpperCase()
    return ALIAS[u] ?? u
}
const esLetra = (x: string) => LETRAS.includes(letra(x))

function rangoNumeros(a: number, b: number): string[] {
    if (b <= a) return [String(a), String(b)]
    // Corpiños de 5 en 5; talles de chicos pares de 2 en 2; el resto de a uno.
    const paso = a >= 70 ? 5 : a >= 6 && a % 2 === 0 && b % 2 === 0 && b <= 16 ? 2 : 1
    const out: string[] = []
    for (let n = a; n <= b; n += paso) out.push(String(n))
    return out.length <= 30 ? out : []
}

function leerParte(parte: string): string[] {
    let p = parte
        .replace(/\(.*?\)/g, ' ')
        .replace(/\btalles?\b|\btalla?s?\b/gi, ' ')
        .replace(/de\s+(pantal[oó]n|remeras?|jean)/gi, ' ')
        .replace(/disponibles?:?/gi, ' ')
        .trim()
        .replace(/^[:.,\s]+|[:.,\s]+$/g, '')
    if (!p) return []
    // "100 lila": se queda con el talle.
    const conColor = p.match(/^(\d+)\s+[a-záéíóúñ ]+$/i)
    if (conColor) p = conColor[1]

    // Rango de números: "85 al 100", "1 al 4". Los de pantalón o calzado (30–69) son un solo talle.
    const rn = p.match(/^(\d+)\s*(?:al|a|-|hasta)\s*(\d+)$/i)
    if (rn) {
        const a = Number(rn[1])
        const b = Number(rn[2])
        if (a >= 30 && a < 70) return [`${a} al ${b}`]
        return rangoNumeros(a, b)
    }
    // Rango de letras: "S al 4XL", "M al 2XL", "P al XL".
    const rl = p.match(/^([a-z0-9]{1,5})\s*(?:al|a|hasta)\s*([a-z0-9]{1,5})$/i)
    if (rl && esLetra(rl[1]) && esLetra(rl[2])) {
        const i = LETRAS.indexOf(letra(rl[1]))
        const j = LETRAS.indexOf(letra(rl[2]))
        if (j > i) return LETRAS.slice(i, j + 1)
    }
    const out: string[] = []
    for (const x of p.split(/,|\by\b|;/i).map((s) => s.trim()).filter(Boolean)) {
        if (/^[\d/ ]+$/.test(x)) out.push(...x.split('/').map((n) => n.trim()).filter(Boolean)) // 85/90/95: tres talles
        else if (/^[a-z0-9]{1,5}(\s*\/\s*[a-z0-9]{1,5})+$/i.test(x)) out.push(x.split('/').map(letra).join('/')) // M/L: un talle
        else if (esLetra(x) || /^\d{1,3}$/.test(x)) out.push(esLetra(x) ? letra(x) : x)
        else return [] // algo que no entendemos: mejor que lo escriba
    }
    return out
}

export function leerTalles(texto?: string | null): string[] {
    let s = String(texto ?? '').trim()
    if (!s) return []
    if (/[uú]nico/i.test(s)) {
        const r = s.match(/(\d{2})\s*(?:-|al|AL)\s*(\d{2})/)
        return [r ? `Único (${r[1]} al ${r[2]})` : 'Único']
    }
    // "T36-42 | talle 36 al 42": un solo talle por rango de pantalón.
    const t = s.match(/^T\s*(\d{2})\s*(?:-|AL)\s*(\d{2})/i)
    if (t) return [`${t[1]} al ${t[2]}`]
    // "Talle 2: abarca talles 85 y 90 | Talle 3: abarca talles 95 y 100"
    if (/abarca/i.test(s)) {
        const out: string[] = []
        for (const m of s.matchAll(/talle\s*(\w+)\s*:\s*abarca\s*talles?\s*(\d+)\s*y\s*(\d+)/gi)) out.push(`${m[1]} (${m[2]} y ${m[3]})`)
        return out
    }
    s = s.split(/\.\s/)[0] // "Talles 6/8/10. Colores disponibles en la foto"
    const out: string[] = []
    for (const parte of s.split('|')) {
        const r = leerParte(parte)
        if (!r.length) return []
        out.push(...r)
    }
    return [...new Set(out)]
}

/** Talles de una publicación: primero la columna de talle; si está vacía, la descripción. */
export function tallesDe(p: { size?: string | null; description?: string | null }): string[] {
    const desdeTalle = leerTalles(p.size)
    if (desdeTalle.length || (p.size ?? '').trim()) return desdeTalle
    const linea = String(p.description ?? '')
        .split(/\n/)
        .map((l) => l.replace(/[^\p{L}\p{N}/,|:\- ]+/gu, ' ').trim())
        .find((l) => /\btalles?\b/i.test(l))
    return linea ? leerTalles(linea.slice(linea.search(/\btalles?\b/i))) : []
}
