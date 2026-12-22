/** Retrato ilustrado fictício (SVG), para as telas do modo de teste mostrarem fotos sem usar a de ninguém. */
function portrait(background: string, skin: string, hair: string, clothes: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${background}"/><circle cx="32" cy="24" r="15" fill="${hair}"/><circle cx="32" cy="28" r="12" fill="${skin}"/><path d="M10 64c2-15 11-21 22-21s20 6 22 21z" fill="${clothes}"/></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

export const REGULATION_PORTRAIT = portrait("#f3d9a4", "#c98d65", "#3b2417", "#7c4a9e")
export const DOCTOR_PORTRAIT = portrait("#a9d6e5", "#e3b08c", "#1f1a17", "#f5f5f5")
export const LABORATORY_PORTRAIT = portrait("#cfe8c6", "#8d5a3b", "#120c09", "#2f7f7a")
