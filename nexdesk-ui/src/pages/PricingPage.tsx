import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { quote } from '@/client'

export default function PricingPage(){
 const [hour,setHour] = useState(9)
 return <section className="container-nd py-14">
  <div className="grid md:grid-cols-2 gap-10 items-center rounded-3xl bg-slate-950 text-white p-8 md:p-14">
    <div>
      <p className="eyebrow"><span/>Session pricing</p>
      <h1 className="text-4xl md:text-5xl tracking-tight font-bold mt-5 mb-6">What will my desk cost?</h1>
      <p className="text-slate-300 leading-7">Each desk has a base rate. Your start time adds up to 25% at the busiest hour, 1 pm IST. The price covers one session of 30 minutes to 12 hours.</p>
      <Link to="/browse" className="inline-flex items-center gap-2 mt-7 bg-blue-600 rounded-xl font-semibold px-5 py-3">Compare desks <ArrowRight size={18}/></Link>
    </div>
    <div className="rounded-2xl bg-white text-slate-900 p-7">
      <p className="text-slate-600">Example for a ₹120 desk</p>
      <output className="block text-5xl tracking-tight font-bold my-6">₹{quote(120,hour)}</output>
      <label>Start time · {String(hour).padStart(2,'0')}:00 IST
        <input type="range" className="w-full mt-5 accent-blue-600" min={0} max={23} value={hour} onChange={e=>setHour(Number(e.target.value))}/>
      </label>
      <div className="flex justify-between text-sm text-slate-500"><span>Midnight</span><span>11 pm</span></div>
    </div>
  </div>
  <div className="max-w-2xl mx-auto py-14 space-y-4">
    <h2 className="text-2xl font-semibold">Before you reserve</h2>
    <p>Prices vary by desk and city. Pick a start time on the workspace page to see your session total. You can find the confirmed amount in My bookings.</p>
    <p>Cancel before the session begins. Once it starts, you have 30 minutes to check in before the desk becomes available again.</p>
  </div>
 </section>
}
