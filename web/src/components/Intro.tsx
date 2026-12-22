'use client'
import Image from 'next/image'
import { useEffect, useState } from 'react'
import logo from '@/assets/logo.png'
import { Credits } from './Credits'
import { useText } from './ui'

/** Shown once per visit on the start page, never to clients who come to book. */
export function Intro() {
  const { t } = useText()
  const [gone, setGone] = useState(false)
  useEffect(() => { document.cookie = 'dwp_intro=1;path=/;samesite=lax' }, [])
  if (gone) return null
  return (
    <div className="intro fixed inset-0 z-50 grid grid-rows-[1fr_auto] bg-page p-6 text-center" onAnimationEnd={(e) => e.target === e.currentTarget && setGone(true)}>
      <div className="grid place-content-center justify-items-center gap-4">
        <Image src={logo} alt="" className="pop size-28" preload />
        <p className="rise font-display text-4xl font-extrabold tracking-tight" style={{ animationDelay: '.35s' }}>DailyWorkPlan</p>
        <p className="rise text-lg text-soft" style={{ animationDelay: '.5s' }}>{t('tagline')}</p>
      </div>
      <div className="rise grid justify-items-center gap-3" style={{ animationDelay: '.7s' }}>
        <Credits centred />
        <button type="button" className="btn-soft" onClick={() => setGone(true)}>{t('skip')}</button>
      </div>
    </div>
  )
}
