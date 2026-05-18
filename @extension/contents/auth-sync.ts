import type { PlasmoCSConfig } from "plasmo"

export const config: PlasmoCSConfig = {
  matches: ["http://localhost:9001/*"],
  run_at: "document_start"
}

window.addEventListener("message", (event) => {
  if (event.data?.type === "RETRO_AUTH_DATA") {
    console.log("[RetroBar Auth CS] Received auth data from web app:", event.data.uid)
    chrome.runtime.sendMessage({
      type: "AUTH_TOKEN",
      token: event.data.token,
      uid: event.data.uid,
      email: event.data.email
    })
  }
})
