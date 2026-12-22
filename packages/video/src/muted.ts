import { createContext } from "react";

/** Set by the host while frames are measured: nothing is heard in a still. */
export const Muted = createContext(false);

/** Set by the host while it reads what a frame is made of: who is in a video, though not apart. */
export const Reading = createContext(false);
