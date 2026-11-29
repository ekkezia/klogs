"use client"

import React from "react"

import s from "./nofoto.module.css"

// iPhone-style video viewfinder laid over the canvas while the camera sits at the phone viewpoint.
// The scene (./index.ts) finds its parts by data-nf and drives them.
const Viewfinder: React.FC = () => (
  <>
    <div className={s.cam} data-nf="cam">
      <div className={s.tbar}>
        <span className={s.timer} data-nf="timer">
          00:00:00
        </span>
        <button type="button" className={s.fmt} data-nf="fmt" aria-label="Switch frame rate">
          <span>HD</span>
          <span className={s.f} data-nf="fps">
            30
          </span>
        </button>
      </div>
      <div className={s.grid} />
      <div className={s.bbar}>
        <div className={s.modes}>
          <span>TIME-LAPSE</span>
          <span>SLO-MO</span>
          <b>VIDEO</b>
          <span>PHOTO</span>
          <span>PORTRAIT</span>
        </div>
        <button type="button" className={s.rec} data-nf="recBtn" aria-label="Record" />
      </div>
    </div>
    <div className={s.flash} data-nf="flash" />
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img className={s.shot} data-nf="shot" alt="Last frame captured" />
  </>
)

export default Viewfinder
