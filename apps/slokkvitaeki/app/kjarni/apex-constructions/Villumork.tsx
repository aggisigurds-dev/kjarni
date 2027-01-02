"use client";

import { Component, type ReactNode } from "react";
import s from "./apexc.module.css";

/** Falli teikningin af húsinu stendur restin af síðunni. */
export default class Villumork extends Component<{ skilabod: string; children: ReactNode }, { fell: boolean }> {
  state = { fell: false };
  static getDerivedStateFromError() { return { fell: true }; }
  render() { return this.state.fell ? <p className={`${s.kort} ${s.kortEfni}`} role="alert">{this.props.skilabod}</p> : this.props.children; }
}
