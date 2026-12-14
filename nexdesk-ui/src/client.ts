export const API = (import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? 'http://127.0.0.1:8000' : 'https://nexdesk-api-tyxy.onrender.com')).replace(/\/+$/, '')
export const photos = [1,2,5,0,3,4].map(n => '/photos/desk'+n+'.webp')
export const deskPhoto = (id:number) => photos[((id-1)*5+Math.floor((id-1)/6))%photos.length]
export const day = (offset=0) => new Date(Date.now()+19800000+offset*86400000).toISOString().slice(0,10)
export const indiaTime = (value:string) => new Date(value+'+05:30')
export function redirectPath(value:string|null){
  return value && /^\/(space\/[^/?#]+|browse|dashboard(\/profile|\/bookings)?|admin)(\?.*)?$/.test(value) && !value.includes('\\') ? value : '/browse'
}
export async function responseData(res: Response){
  const data = await res.json().catch(()=>null)
  if (!data) throw new Error('The workspace service is unavailable. Please retry.')
  if (Array.isArray(data.detail)) data.detail = data.detail.map((e:{msg:string})=>e.msg).join(' ')
  return data
}
export function quote(base:number,hour:number){
  return (base*(1+0.25*Math.exp(-((hour-13)**2)/32))).toFixed(2)
}
