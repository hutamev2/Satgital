"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Home, Compass, Grid3X3, Moon, Sun, Heart, MessageCircle, Menu, Plus, UserRound, X } from "lucide-react";
import { getSupabase } from "@/lib/supabase";
import { useMessageNotifications } from "@/lib/use-message-notifications";
import { AccountPanel } from "./AccountPanel";

export function Header() {
  const pathname = usePathname().split("/")[1];
  const [dark, setDark] = useState(true);
  useEffect(() => {
    let isDark = true;
    try { isDark = localStorage.getItem("market-theme") !== "light"; } catch { /* Depolama kapalı. */ }
    setDark(isDark);
    document.documentElement.dataset.theme = isDark ? "dark" : "light";
  }, []);
  function toggleTheme() {
    const theme = dark ? "light" : "dark";
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem("market-theme", theme); } catch { /* Yalnızca bu sayfada uygula. */ }
    setDark(!dark);
  }
  const [signedIn, setSignedIn] = useState(false);
  const [userId, setUserId] = useState("");
  const unread = useMessageNotifications(userId);
  const [authReady, setAuthReady] = useState(false);
  const [name, setName] = useState("Hesabım");
  const [open, setOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [favoriteCount,setFavoriteCount]=useState(0);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) {
      setAuthReady(true);
      return;
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user.id ?? "");
      setSignedIn(Boolean(session?.user));
      setName(session?.user.user_metadata.full_name || "Hesabım");
      setAuthReady(true);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(()=>{
    const supabase=getSupabase();
    if(!supabase||!signedIn){setFavoriteCount(0);return;}
    const load=async()=>{
      const {count}=await supabase.from("favorites").select("listing_id",{count:"exact",head:true});
      setFavoriteCount(count??0);
    };
    void load();
    window.addEventListener("satgital:favorites-changed",load);
    return()=>window.removeEventListener("satgital:favorites-changed",load);
  },[signedIn]);


  const sellHref = authReady && !signedIn ? "/giris?reason=listing" : "/ilan-ver";
  const current = (...pages: string[]) => pages.includes(pathname) ? "page" : undefined;

  return (<>
    <header className="site-header">
      <div className="container header-inner">
        <Link className="brand" href="/" aria-label="Satgital ana sayfa">
          <img className="brand-logo" src="/brand/satgital-logo.png" width="859" height="216" alt="Satgital" />
        </Link>
        <nav className="desktop-nav" aria-label="Ana menü">
          <Link href="/#kategoriler"><Grid3X3 size={17} /> Kategoriler</Link>
          <Link href="/ilanlar">Keşfet</Link>
          <Link href="/fiyat-karsilastir/">Fiyat karşılaştır</Link>
        </nav>
        <div className="header-actions">
          <button className="theme-toggle" aria-label={dark ? "Açık temaya geç" : "Koyu temaya geç"} onClick={toggleTheme}>
            {dark ? <Sun size={20} /> : <Moon size={20} />}
          </button>
          {signedIn && <Link className="icon-link chat-indicator" href="/mesajlar/" aria-label={`Mesajlarım, ${unread} okunmamış`}><MessageCircle size={20} />{unread > 0 && <b>{unread > 99 ? "99+" : unread}</b>}</Link>}
          <Link className="icon-link favorite-header-link desktop-only" href="/favorilerim" aria-label={`Favorilerim${favoriteCount?` (${favoriteCount})`:""}`}><Heart size={20} />{favoriteCount>0&&<span>{favoriteCount>99?"99+":favoriteCount}</span>}</Link>
          {authReady && (signedIn
            ? <button className="login-link auth-button account-trigger" aria-label={`Hesabım, ${name}`} onClick={() => setOpen(true)} aria-haspopup="dialog"><UserRound size={20} /> {name}</button>
            : <Link className="login-link desktop-only" href="/giris"><UserRound size={20} /> Giriş yap</Link>
          )}
          <Link aria-label="Ücretsiz ilan ver" className="primary-button header-cta" href={sellHref}><Plus size={19} /> <span>İlan ver</span></Link>
          <button className="mobile-menu" aria-label={menuOpen ? "Menüyü kapat" : "Menüyü aç"} aria-expanded={menuOpen} onClick={() => setMenuOpen((value) => !value)}>{menuOpen ? <X /> : <Menu />}</button>
        </div>
      </div>
      {menuOpen && <nav className="mobile-nav" aria-label="Mobil menü">
        <Link href="/ilanlar" onClick={() => setMenuOpen(false)}><Grid3X3 /> İlanları keşfet</Link>
        <Link href="/fiyat-karsilastir/" onClick={() => setMenuOpen(false)}>Fiyat karşılaştır</Link>
        {signedIn && <Link href="/mesajlar/" onClick={() => setMenuOpen(false)}><MessageCircle /> Mesajlarım {unread > 0 && <span>{unread}</span>}</Link>}
        <Link href="/favorilerim" onClick={() => setMenuOpen(false)}><Heart /> Favorilerim {favoriteCount > 0 && <span>{favoriteCount}</span>}</Link>
        {!signedIn && <Link href="/giris" onClick={() => setMenuOpen(false)}><UserRound /> Giriş yap</Link>}
        <Link href={sellHref} onClick={() => setMenuOpen(false)}><Plus /> Ücretsiz ilan ver</Link>
      </nav>}
    </header>
    <nav className="bottom-nav" aria-label="Hızlı erişim" onClick={() => setMenuOpen(false)}>
      <Link href="/" aria-current={current("")}><Home />Ana sayfa</Link>
      <Link href="/ilanlar/" aria-current={current("ilanlar","ilan-detay","satici")}><Compass />Keşfet</Link>
      <Link href={sellHref} className="bottom-add" aria-current={current("ilan-ver")}><span><Plus /></span>İlan ver</Link>
      <Link href="/mesajlar/" aria-current={current("mesajlar")}><MessageCircle />Mesajlar
        {unread > 0 && <b aria-label={`${unread} okunmamış mesaj`}>{unread > 99 ? "99+" : unread}</b>}
      </Link>
      {signedIn ? <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-expanded={open}
        aria-current={current("ilanlarim","ayarlar","tekliflerim","aldigim-ilanlar","sattigim-ilanlar","bakiye-yukle","favorilerim")}>
        <UserRound />Hesabım
      </button> : <Link href="/giris/" aria-current={current("giris")}><UserRound />Giriş yap</Link>}
    </nav>
    {open && <AccountPanel name={name} userId={userId} onClose={() => setOpen(false)} />}
    </>
  );
}
