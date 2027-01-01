import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, Bookmark, Camera, Heart, MessageCircle, MoreHorizontal, Music2, Play, Plus, Repeat2, Search, Send, Share2, ThumbsUp, type LucideIcon } from 'lucide-react';
import type { Reseau } from '../../lib/reseaux/types';

// Account names as they appear on each network
const COMPTES: Record<Reseau, string> = { Instagram: 'vandaele_environnement', Facebook: 'Vandaele Environnement & Travaux en milieu naturel', TikTok: 'etsvandaele' };
const L = 390, H = 693, LOGO = `${import.meta.env.BASE_URL}icon-192.png`, OMBRE = { textShadow: '0 1px 3px rgba(0,0,0,.55)' };
// The networks cut the text: what stays readable without a tap
const debut = (t: string, n: number) => { const x = t.replace(/\s*\n+\s*/g, ' ').trim(); return x.length > n ? { mot: `${x.slice(0, n).replace(/\s+\S*$/, '')}… `, coupe: true } : { mot: x, coupe: false }; };

const Logo = ({ t }: { t: number }) => <img src={LOGO} alt="" className="rounded-full bg-white object-cover flex-shrink-0" style={{ width: t, height: t }} />;
const Icone = ({ i: I, plein = false }: { i: LucideIcon; plein?: boolean }) => <I size={29} strokeWidth={1.9} fill={plein ? 'currentColor' : 'none'} style={{ filter: 'drop-shadow(0 1px 2px rgba(0,0,0,.45))' }} />;

function Habillage({ r, texte, son }: { r: Reseau; texte: string; son: string }) {
  const c = debut(texte, r === 'Instagram' ? 36 : 78), suite = (m: string) => c.coupe && <span className="opacity-80 font-semibold">{m}</span>;
  const colonne = (x: ReactNode) => <div className="absolute right-3 bottom-[26px] flex flex-col items-center gap-[21px]">{x}</div>;
  return (
    <div className="absolute inset-0 text-white pointer-events-none" style={OMBRE}>
      <div className="absolute inset-x-0 bottom-0 h-[210px] bg-gradient-to-t from-black/55 to-transparent" />
      {r === 'Instagram' && <><div className="absolute top-4 inset-x-4 flex justify-between items-center"><b className="text-[22px]">Reels</b><Icone i={Camera} /></div>
        {colonne(<><Icone i={Heart} /><Icone i={MessageCircle} /><Icone i={Repeat2} /><Icone i={Send} /><Icone i={MoreHorizontal} /><span className="rounded-md border-2 border-white overflow-hidden"><img src={LOGO} alt="" className="w-6 h-6 bg-white" /></span></>)}
        <div className="absolute left-3.5 right-[74px] bottom-5 text-[14px] leading-[19px]"><p className="flex items-center gap-2 mb-2"><Logo t={32} /><b className="truncate">{COMPTES[r]}</b><span className="border border-white/80 rounded-lg px-2 py-px text-[12px] font-semibold">Suivre</span></p><p>{c.mot}{suite('plus')}</p><p className="flex items-center gap-1.5 mt-2 text-[12px]"><Music2 size={13} className="flex-shrink-0" /><span className="truncate">{son || `${COMPTES[r]} · Audio d'origine`}</span></p></div></>}
      {r === 'Facebook' && <><div className="absolute top-4 inset-x-4 flex justify-between items-center"><span className="flex items-center gap-3"><Icone i={ArrowLeft} /><b className="text-[20px]">Reels</b></span><span className="flex gap-4"><Icone i={Search} /><Icone i={Camera} /></span></div>
        {colonne(<><Icone i={ThumbsUp} /><Icone i={MessageCircle} /><Icone i={Share2} /><Icone i={MoreHorizontal} /></>)}
        <div className="absolute left-3.5 right-[74px] bottom-5 text-[14px] leading-[19px]"><p className="flex items-center gap-2 mb-2"><Logo t={36} /><b className="truncate">{COMPTES[r]}</b><span className="font-semibold whitespace-nowrap flex-shrink-0">· Suivre</span></p><p>{c.mot}{suite('Voir plus')}</p></div></>}
      {r === 'TikTok' && <><div className="absolute top-4 inset-x-4 flex items-center"><span className="flex-1 flex justify-center gap-5 text-[16px] font-semibold"><span className="opacity-70">Abonnements</span><span className="border-b-2 border-white pb-1">Pour toi</span></span><Icone i={Search} /></div>
        {colonne(<><span className="relative"><Logo t={46} /><span className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-[#FE2C55] flex items-center justify-center"><Plus size={14} strokeWidth={3} /></span></span><Icone i={Heart} plein /><Icone i={MessageCircle} plein /><Icone i={Bookmark} plein /><Icone i={Share2} plein /><span className="w-11 h-11 rounded-full bg-[#1C1C1E] flex items-center justify-center"><Logo t={24} /></span></>)}
        <div className="absolute left-3.5 right-[84px] bottom-5 text-[15px] leading-[20px]"><b className="block mb-1">{COMPTES[r]}</b><p>{c.mot}{suite('plus')}</p><p className="flex items-center gap-1.5 mt-2 text-[13px]"><Music2 size={14} className="flex-shrink-0" /><span className="truncate">son original - {COMPTES[r]}</span></p></div></>}
    </div>
  );
}

// Photo series: a post of the feed on Facebook and Instagram, a full-screen slideshow on TikTok
function Fil({ r, texte, photos }: { r: 'Instagram' | 'Facebook'; texte: string; photos: string[] }) {
  const c = debut(texte, r === 'Instagram' ? 80 : 130), legende = <p className="px-3.5 text-[14px] leading-[19px]">{r === 'Instagram' && <b>{COMPTES[r]} </b>}{c.mot}{c.coupe && <span className="text-[#5B6560]">{r === 'Instagram' ? 'plus' : 'Voir plus'}</span>}</p>;
  return (
    <div className="absolute inset-0 bg-white text-[#1C1C1E]">
      <p className="flex items-center gap-2.5 px-3.5 py-3 text-[14px]"><Logo t={36} /><b className="flex-1 min-w-0 truncate">{COMPTES[r]}</b><MoreHorizontal size={22} /></p>
      {r === 'Facebook' && <div className="pb-2.5">{legende}</div>}
      {r === 'Instagram' ? <><div className="flex overflow-x-auto snap-x snap-mandatory">{photos.map((u, i) => <span key={u} className="relative snap-center flex-shrink-0 w-full"><img src={u} alt={`Photo ${i + 1}`} className="w-full aspect-[4/5] object-cover" /><span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/65 text-white text-[12px]">{i + 1}/{photos.length}</span></span>)}</div>
        <p className="flex gap-4 px-3.5 py-2.5"><Heart size={25} /><MessageCircle size={25} /><Send size={25} /><Bookmark size={25} className="ml-auto" /></p>{legende}</>
        : <><div className="grid grid-cols-2 gap-[3px]">{photos.slice(0, 4).map((u, i) => <span key={u} className={`relative ${photos.length === 1 || (photos.length === 3 && i === 0) ? 'col-span-2' : ''}`}><img src={u} alt={`Photo ${i + 1}`} className={`w-full object-cover ${photos.length === 1 ? 'aspect-[4/5]' : photos.length === 3 && i === 0 ? 'aspect-[2/1]' : 'aspect-square'}`} />{i === 3 && photos.length > 4 && <span className="absolute inset-0 bg-black/50 text-white text-[30px] font-semibold flex items-center justify-center">+{photos.length - 4}</span>}</span>)}</div>
          <p className="flex justify-around px-3.5 py-3 text-[13px] font-semibold text-[#5B6560]"><span className="flex items-center gap-1.5"><ThumbsUp size={19} />J'aime</span><span className="flex items-center gap-1.5"><MessageCircle size={19} />Commenter</span><span className="flex items-center gap-1.5"><Share2 size={19} />Partager</span></p></>}
    </div>
  );
}

// How the publication looks on a phone, drawn at real size then reduced to the space available
export default function Apercu({ r, video, photos, texte, son = '' }: { r: Reseau; video?: string | null; photos: string[]; texte: string; son?: string }) {
  const cadre = useRef<HTMLDivElement>(null), film = useRef<HTMLVideoElement>(null), [k, setK] = useState(.6), [pause, setPause] = useState(false);
  useEffect(() => { const el = cadre.current; if (!el) return; const ro = new ResizeObserver(() => setK(el.clientWidth / L)); ro.observe(el); return () => ro.disconnect(); }, []);
  const jouer = () => { const v = film.current; if (!v) return; if (v.paused) { v.muted = false; v.play().catch(() => undefined); } else v.pause(); };
  return (
    <div ref={cadre} role="group" aria-label={`Aperçu sur ${r}`} className="relative w-full aspect-[390/693] rounded-[22px] overflow-hidden bg-black shadow-[0_0_0_1px_rgba(0,0,0,.12)]">
      <div className="absolute left-0 top-0 origin-top-left" style={{ width: L, height: H, transform: `scale(${k})` }}>
        {photos.length > 0 && r !== 'TikTok' ? <Fil r={r} texte={texte} photos={photos} /> : <>
          {photos.length > 0 ? <div className="absolute inset-0 flex overflow-x-auto snap-x snap-mandatory">{photos.map((u, i) => <span key={u} className="snap-center flex-shrink-0 w-full h-full flex items-center"><img src={u} alt={`Photo ${i + 1}`} className="w-full" /></span>)}</div>
            : video && <button type="button" onClick={jouer} aria-label={pause ? 'Lire la vidéo' : 'Mettre en pause'} className="absolute inset-0"><video key={video} ref={film} src={video} autoPlay muted loop playsInline onPlay={() => setPause(false)} onPause={() => setPause(true)} className="w-full h-full object-cover" />{pause && <span className="absolute inset-0 m-auto w-16 h-16 rounded-full bg-black/50 text-white flex items-center justify-center"><Play size={30} fill="currentColor" className="ml-1" /></span>}</button>}
          <Habillage r={r} texte={texte} son={son} /></>}
      </div>
    </div>
  );
}
