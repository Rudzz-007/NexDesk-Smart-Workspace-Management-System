import { useEffect, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Calendar, MapPin, Search, Pause, Play, QrCode, Clock, CheckCircle } from 'lucide-react'
import { API, day, deskPhoto, photos, responseData } from '@/client'
import { SpaceCard, type DeskData } from '@/components/ui/SpaceCard'
import { CityLandmarkIcon } from '@/components/ui/CityLandmarkIcon'

const cities = ['Bangalore','Mumbai','Delhi NCR','Hyderabad','Pune','Chennai','Kolkata','Ahmedabad','Jaipur','Kochi','Chandigarh','Indore']
const slides = [photos[1],photos[0],photos[2]]
export default function HomePage() {
  const navigate = useNavigate()
  const [city,setCity] = useState('')
  const [date,setDate] = useState(day(1))
  const [desks,setDesks] = useState<DeskData[]>([])
  const [status,setStatus] = useState('loading')
  const [index,show] = useState(0)
  const [paused,pause] = useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(()=>{
    if(paused) return
    const id = setTimeout(()=>show((index+1)%slides.length),6500)
    return ()=>clearTimeout(id)
  },[index,paused])
  useEffect(()=>{
    if(status!=='loading') return
    const controller = new AbortController()
    fetch(API+'/desks/',{signal:controller.signal}).then(async res=>{
      if(!res.ok) throw Error()
      const data = await responseData(res)
      const active:DeskData[] = data.desks.filter((d:DeskData)=>d.is_active==='available')
      const unique = new Map<string,DeskData>()
      for (const d of active) unique.set(d.location.split(',').pop()!.trim(),d)
      const picks = new Map<string,DeskData>()
      for (const d of [...unique.values(), ...active]) if (!picks.has(deskPhoto(d.id))) picks.set(deskPhoto(d.id),d)
      setDesks([...new Set([...picks.values(), ...active])].slice(0,6))
      setStatus('ready')
    }).catch(()=>{if(!controller.signal.aborted)setStatus('error')})
    return ()=>controller.abort()
  },[status])
  return <div className="container-nd">
    <section className="studio" aria-label="Find a workspace">
      {slides.map((url,i)=><img alt="" key={url} src={url} className={i===index?'in-frame':''}/>)}
      <div className="studio-copy">
        <p className="eyebrow"><span/> Flexible coworking in India</p>
        <h1>Find your space.<br/><em>Do your best work.</em></h1>
        <p>Choose a city, pick a desk and book a session that fits your day.</p>
      </div>
      <div className="studio-controls">
        <button aria-label={paused?'Play slideshow':'Pause slideshow'} onClick={()=>pause(!paused)}>{paused?<Play size={15}/>:<Pause size={15}/>}</button>
        <span>0{index+1} / 03</span>
        {[-1,1].map(step=><button key={step} aria-label={step===1?'Next photo':'Previous photo'} onClick={()=>show((index+step+3)%3)}>{step===1?<ArrowRight size={19}/>:<ArrowLeft size={19}/>}</button>)}
      </div>
      {!paused && <div key={index} className="studio-progress"/>}
    </section>
    <form className="desk-search" onSubmit={e=>{
      e.preventDefault()
      navigate('/browse?'+new URLSearchParams(city?{city,date}:{date}))
    }}>
      <label><MapPin/><span>Location<select value={city} id="hero-city" onChange={e=>setCity(e.target.value)}>
        <option value="">All cities</option>{cities.map(c=><option key={c}>{c}</option>)}
      </select></span></label>
      <label><Calendar/><span>Booking date<input id="hero-date" type="date" required min={day()} value={date} onChange={e=>setDate(e.target.value)}/></span></label>
      <button id="hero-search-btn"><Search size={20}/>Find desks</button>
    </form>
    <section id="desks" className="pb-14">
      <div className="flex justify-between items-center gap-3 mb-6">
        <h2 className="text-2xl md:text-3xl font-bold tracking-tight">Featured workspaces</h2>
        <Link className="flex items-center gap-2 text-blue-600 font-semibold text-sm shrink-0" to="/browse">View all <ArrowRight size={17}/></Link>
      </div>
      {status==='error' ? <div role="alert" className="p-6 rounded-2xl bg-blue-50">Live availability is temporarily unavailable. <button className="underline cursor-pointer" onClick={()=>setStatus('loading')}>Retry</button></div> :
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {status==='loading'? [1,2,3].map(n=><div key={n} className="h-64 rounded-2xl bg-slate-100 animate-pulse"/>):
        desks.length? desks.map(d=><SpaceCard key={d.id} desk={d} image={deskPhoto(d.id)} onBook={()=>navigate('/space/'+d.id+'?date='+date)}/>):<p>No active desks right now.</p>}
      </div>}
    </section>
    <section className="grid md:grid-cols-3 gap-8 bg-slate-950 text-white rounded-3xl p-8 md:p-12">
      {[[Clock,'Choose a session','Select a date and a time slot from 30 minutes to 12 hours.'],[CheckCircle,'Confirm your price','Review the total before booking. Cancel before your session starts.'],[QrCode,'Check in on arrival','Open My bookings and check in during the first 30 minutes.']].map(([Icon,title,body]:any)=><div key={title}><Icon className="text-blue-300 mb-5"/><h3 className="font-semibold text-xl mb-2">{title}</h3><p className="text-slate-300 text-sm leading-6">{body}</p></div>)}
    </section>
    <section className="py-16"><h2 className="text-3xl font-bold tracking-tight mb-6">Explore by city</h2>
      <div className="grid gap-4 grid-cols-2 md:grid-cols-4">{cities.map(c=><Link key={c} className="flex gap-3 items-center border border-slate-200 rounded-xl p-4 hover:bg-blue-50 hover-lift" to={'/browse?city='+encodeURIComponent(c)}><CityLandmarkIcon city={c} className="w-7 h-7 text-blue-600"/>{c}</Link>)}</div>
    </section>
  </div>
}
