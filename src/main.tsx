import React from "react"
import ReactDOM from "react-dom/client"
import App from "./App"
import "./index.css"
import "./i18n"

// Prohibit text selection, copy, and context menu across web game shell
if (typeof document !== "undefined") {
  document.addEventListener("copy", (e) => e.preventDefault())
  document.addEventListener("selectstart", (e) => e.preventDefault())
  document.addEventListener("contextmenu", (e) => e.preventDefault())

  // Prohibit browser / touch zoom gestures (pinch, ctrl+wheel, double tap, iOS gestures)
  window.addEventListener(
    "wheel",
    (e) => {
      if (e.ctrlKey) e.preventDefault()
    },
    { passive: false },
  )

  document.addEventListener(
    "touchmove",
    (e) => {
      if (e.touches.length > 1) {
        e.preventDefault()
      }
    },
    { passive: false },
  )

  let lastTouchEnd = 0
  document.addEventListener(
    "touchend",
    (e) => {
      const now = Date.now()
      if (now - lastTouchEnd <= 300) {
        e.preventDefault()
      }
      lastTouchEnd = now
    },
    { passive: false },
  )

  document.addEventListener("gesturestart", (e) => e.preventDefault())
  document.addEventListener("gesturechange", (e) => e.preventDefault())
  document.addEventListener("gestureend", (e) => e.preventDefault())
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
