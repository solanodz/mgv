import { Config } from "@remotion/cli/config";

// ANGLE: shader (WebGL) backgrounds render empty with headless Chrome's default renderer.
Config.setChromiumOpenGlRenderer("angle");
