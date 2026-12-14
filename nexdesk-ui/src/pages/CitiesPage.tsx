import { API } from '@/client';
import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MapPin, Building2, ArrowRight, Sparkles, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { type DeskData } from '@/components/ui/SpaceCard';
import { useAuth } from '@/context/AuthContext';
import { CityLandmarkIcon } from '@/components/ui/CityLandmarkIcon';

interface CityInfo {
  name: string;
  region: string;
  image: string;
  landmark: string;
  description?: string;
}

const CITIES_INFO: CityInfo[] = [
  {
    name: 'Bangalore',
    region: 'Karnataka • Silicon Valley of India',
    image: '/cities/Bangalore.webp',
    landmark: 'Bangalore Palace',
    description: 'Prime tech parks & startup hubs across Koramangala, HSR Layout, and Outer Ring Road.',
  },
  {
    name: 'Mumbai',
    region: 'Maharashtra • Financial Capital',
    image: '/cities/Mumbai.webp',
    landmark: 'Gateway of India',
    description: 'Executive workspaces across BKC, Lower Parel, Powai, and Andheri tech corridors.',
  },
  {
    name: 'Delhi NCR',
    region: 'National Capital Region',
    image: '/cities/New_Delhi.webp',
    landmark: 'Rashtrapati Bhavan',
    description: 'Corporate suites across Gurgaon Cyber City, Noida Sector 62, and South Delhi.',
  },
  {
    name: 'Hyderabad',
    region: 'Telangana • HITEC City Corridor',
    image: '/cities/Hyderabad.webp',
    landmark: 'Charminar',
    description: 'Modern hot desks across HITEC City, Gachibowli, and Jubilee Hills IT districts.',
  },
  {
    name: 'Pune',
    region: 'Maharashtra • Oxford of the East',
    image: '/cities/Pune.webp',
    landmark: 'Shaniwar Wada',
    description: 'Vibrant coworking environments in Hinjewadi, Baner, Viman Nagar, and Kalyani Nagar.',
  },
  {
    name: 'Chennai',
    region: 'Tamil Nadu • SaaS Capital',
    image: '/cities/Chennai.webp',
    landmark: 'Chennai Central',
    description: 'High-speed workspaces along OMR IT Corridor, Guindy, and T. Nagar.',
  },
  {
    name: 'Kolkata',
    region: 'West Bengal • Cultural & Tech Hub',
    image: '/cities/Kolkata.webp',
    landmark: 'Kolkata Maidan',
    description: 'Collaborative workspaces across Salt Lake Sector V and New Town tech corridors.',
  },
  {
    name: 'Ahmedabad',
    region: 'Gujarat • GIFT City & Commerce Corridor',
    image: '/cities/Ahmedabad.webp',
    landmark: 'Atal Bridge',
    description: 'Emerging financial & corporate centers across SG Highway and Satellite.',
  },
  {
    name: 'Jaipur',
    region: 'Rajasthan • Pink City Corridor',
    image: '/cities/Jaipur.webp',
    landmark: 'Hawa Mahal',
    description: 'Creative and entrepreneurial workspaces across Malviya Nagar and C-Scheme.',
  },
  {
    name: 'Kochi',
    region: 'Kerala • SmartCity & Infopark',
    image: '/cities/Kochi.webp',
    landmark: 'Chinese fishing nets at sunset',
    description: 'Tech hubs overlooking waterways and IT campuses in Kakkanad.',
  },
  {
    name: 'Chandigarh',
    region: 'Punjab & Haryana • IT Park Corridor',
    image: '/cities/Chandigarh.webp',
    landmark: 'Open Hand Monument',
    description: 'Structured, planned workspace environments in Rajiv Gandhi Chandigarh IT Park.',
  },
  {
    name: 'Indore',
    region: 'Madhya Pradesh • Super Corridor Hub',
    image: '/cities/Indore.webp',
    landmark: 'Rajwada Palace',
    description: 'Fast-growing commercial centers across Vijay Nagar and Super Corridor.',
  },
];

/* ─── High-quality fallback desks for unauthenticated / demo mode matching BrowsePage ──── */


export default function CitiesPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [rawDesks, setRawDesks] = useState<DeskData[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const headers: Record<string, string> = {};
    if (user?.access_token) {
      headers['Authorization'] = `Bearer ${user.access_token}`;
    }

    fetch(`${API}/desks/`, { headers })
      .then(async r => {
        if (r.ok) {
          const data = await r.json();
          const list: DeskData[] = Array.isArray(data) ? data : (data.desks ?? []);
          setRawDesks(list);
        } else {
          setRawDesks([]);
        }
      })
      .catch(() => setRawDesks([]))
      .finally(() => setLoading(false));
  }, [user?.access_token]);

  /* Calculate desk count per city client-side */
  const cityDeskCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const city of CITIES_INFO) {
      const q = city.name.toLowerCase();
      const count = rawDesks.filter(d => 
        d.location && d.location.toLowerCase().includes(q)
      ).length;
      counts[city.name] = count;
    }
    return counts;
  }, [rawDesks]);

  return (
    <div className="bg-[#f8fafc] min-h-screen pb-20">
      {/* ─── Hero Section ─── */}
      <section className="bg-gradient-to-br from-[#eff6ff] via-white to-[#f8fafc] border-b border-[#e2e8f0] py-16 sm:py-24 text-center px-4 relative overflow-hidden">
        <div className="absolute inset-0 bg-grid-pattern opacity-10 pointer-events-none" />
        <div className="max-w-3xl mx-auto relative z-10">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#3b82f6]/10 text-[#2563eb] text-xs font-semibold uppercase tracking-wider mb-4">
            <MapPin size={13} />
            Nationwide Network
          </span>
          <h1 className="text-3xl sm:text-5xl font-black text-[#0f172a] tracking-tight leading-tight">
            NexDesk is available <span className="text-[#3b82f6]">across India</span>
          </h1>
          <p className="text-base sm:text-lg text-[#64748b] mt-4 max-w-2xl mx-auto font-medium">
            Explore hot desks across prime tech corridors, business districts, and emerging startup hubs. Real-time availability, dynamic pricing, and instant QR check-in.
          </p>
        </div>
      </section>

      {/* ─── Cities Grid Section ─── */}
      <section className="container-nd py-16 px-4 max-w-6xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-10 pb-6 border-b border-[#e2e8f0]">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0f172a]">12 Cities across India</h2>
            <p className="text-sm text-[#64748b] mt-1">Select a city to filter our live desk inventory.</p>
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#64748b]">
            <ShieldCheck size={16} className="text-[#22c55e]" />
            Check in within 30 minutes of your start time
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="bg-white border border-[#e2e8f0] rounded-2xl h-80 animate-pulse p-4 flex flex-col justify-between">
                <div className="w-full h-44 bg-slate-100 rounded-xl mb-4" />
                <div className="h-6 bg-slate-100 rounded-md w-1/2 mb-2" />
                <div className="h-4 bg-slate-100 rounded-md w-3/4" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {CITIES_INFO.map((city) => {
              const count = cityDeskCounts[city.name] || 0;
              return (
                <Link
                  key={city.name}
                  to={`/browse?city=${encodeURIComponent(city.name)}`}
                  className="bg-white border border-[#e2e8f0] rounded-xl overflow-hidden shadow-sm hover:shadow-md hover:border-[#3b82f6] transition-all duration-200 flex flex-col group cursor-pointer hover-lift"
                >
                  {/* Card Header / Image */}
                  <div className="relative h-48 w-full overflow-hidden bg-slate-100">
                    <img
                      src={city.image}
                      alt={city.landmark} loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                    
                    {/* Badge placement */}
                    <div className="absolute top-3.5 right-3.5 z-10">
                      {count > 0 ? (
                        <Badge variant="available" dot className="bg-white/95 backdrop-blur-md shadow-xs font-bold">
                          {count} {count === 1 ? 'desk' : 'desks'} available
                        </Badge>
                      ) : (
                        <Badge variant="category" className="bg-white/95 backdrop-blur-md text-[#475569] shadow-xs font-bold">
                          Coming soon
                        </Badge>
                      )}
                    </div>

                    <div className="absolute bottom-3.5 left-3.5 right-3.5 z-10 text-white">
                      <h3 className="text-white text-xl font-black tracking-tight flex items-center justify-between">
                        <span className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center shrink-0 shadow-sm">
                            <CityLandmarkIcon city={city.name} className="w-4 h-4 text-[#3b82f6]" />
                          </div>
                          {city.name}
                        </span>
                        <ArrowRight size={18} className="opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-[#3b82f6] bg-white rounded-full p-0.5" />
                      </h3>
                      <p className="text-xs text-white font-medium mt-1 truncate">
                        {city.region}
                      </p>
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="p-5 flex-1 flex flex-col justify-between bg-white">
                    <p className="text-xs sm:text-sm text-[#64748b] leading-relaxed">
                      {city.description || `On-demand hot desks, meeting tables, and private focus rooms across prime tech hubs in ${city.name}.`}
                    </p>

                    <div className="mt-4 pt-4 border-t border-[#f1f5f9] flex items-center justify-between text-xs font-bold text-[#3b82f6] group-hover:text-[#2563eb]">
                      <span>Explore {city.name} desks</span>
                      <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
        <details className="mt-8 text-sm text-slate-600">
          <summary className="cursor-pointer">City photography credits</summary>
          <p className="my-3">Images from Wikimedia Commons, resized to WebP and cropped for the cards. Each image retains its linked license.</p>
          <ul className="space-y-2">
            <li><a className="underline" href="https://commons.wikimedia.org/wiki/File:Bangalore_palace_IMG_20121230_154849.jpg">Bangalore Palace</a> · C.arunrathnakumar · <a className="underline" href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a></li>
            <li><a className="underline" href="https://commons.wikimedia.org/wiki/File:Mumbai_03-2016_30_Gateway_of_India.jpg">Gateway of India</a> · A.Savin · <a className="underline" href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a></li>
            <li><a className="underline" href="https://commons.wikimedia.org/wiki/File:Forecourt%2C_Rashtrapati_Bhavan_-_1.jpg">Rashtrapati Bhavan</a> · Ronakshah1990 · <a className="underline" href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a></li>
            <li><a className="underline" href="https://commons.wikimedia.org/wiki/File:Charminar-Pride_of_Hyderabad.jpg">Charminar</a> · Gopikrishna Narla · <a className="underline" href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a></li>
            <li><a className="underline" href="https://commons.wikimedia.org/wiki/File:Shanivar_Wada%2CPune.jpg">Shaniwar Wada</a> · Rohan Sandeep Pawar · <a className="underline" href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a></li>
            <li><a className="underline" href="https://commons.wikimedia.org/wiki/File:Chennai_Central.jpg">Chennai Central</a> · jamal haider from india · <a className="underline" href="https://creativecommons.org/licenses/by-sa/2.0/">CC BY-SA 2.0</a></li>
            <li><a className="underline" href="https://commons.wikimedia.org/wiki/File:Kolkata_maidan.jpg">Kolkata Maidan</a> · NalGup20 · <a className="underline" href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a></li>
            <li><a className="underline" href="https://commons.wikimedia.org/wiki/File:Atal_Pedestrian_Bridge_at_Night.jpg">Atal Bridge</a> · KartikMistry · <a className="underline" href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a></li>
            <li><a className="underline" href="https://commons.wikimedia.org/wiki/File:East_facade_Hawa_Mahal_Jaipur_from_ground_level_%28July_2022%29_-_img_01.jpg">Hawa Mahal</a> · Chainwit. · <a className="underline" href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a></li>
            <li><a className="underline" href="https://commons.wikimedia.org/wiki/File:07.10.2007_Sunset_at_Kochi-Fishernets.jpg">Chinese fishing nets at sunset</a> · Kno-Biesdorf · <a className="underline" href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a></li>
            <li><a className="underline" href="https://commons.wikimedia.org/wiki/File:Open_Hand_monument%2C_Chandigarh.jpg">Open Hand Monument</a> · Raakesh Blokhra · <a className="underline" href="https://creativecommons.org/licenses/by-sa/2.0/">CC BY-SA 2.0</a></li>
            <li><a className="underline" href="https://commons.wikimedia.org/wiki/File:Indore_Rajwada01.jpg">Rajwada Palace</a> · DeepakNigam · <a className="underline" href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a></li>
          </ul>
        </details>
      </section>
    </div>
  );
}

function ChevronRight(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg 
      {...props} 
      xmlns="http://www.w3.org/2000/svg" 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round"
    >
      <path d="m9 18 6-6-6-6"/>
    </svg>
  );
}
