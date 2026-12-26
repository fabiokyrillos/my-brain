"use client";

import { createContext, useContext } from "react";
import type { Done } from "./done-line";

export const Saved = createContext<((done: Done) => void) | null>(null);
/** What a form calls after a save: closes what it was opened in, and says it. */
export const useSaved = () => useContext(Saved);
