"use client"
import { useEffect } from "react"

interface GHLChatWidgetProps {
  nonce?: string
}

export function GHLChatWidget({ nonce = '' }: GHLChatWidgetProps) {
  useEffect(() => {
    const widgetId = process.env.NEXT_PUBLIC_GHL_CHAT_WIDGET_ID
    const locationId = process.env.NEXT_PUBLIC_GHL_LOCATION_ID

    if (!widgetId || !locationId) {
      if (process.env.NODE_ENV === "development") {
        console.warn(
          "[GHLChatWidget] Missing env vars: NEXT_PUBLIC_GHL_CHAT_WIDGET_ID and/or NEXT_PUBLIC_GHL_LOCATION_ID"
        )
      }
      return
    }

    const div = document.createElement("div")
    div.setAttribute("data-chat-widget", "")
    div.setAttribute("data-widget-id", widgetId)
    div.setAttribute("data-location-id", locationId)
    document.body.appendChild(div)

    const script = document.createElement("script")
    script.src = "https://widgets.leadconnectorhq.com/loader.js"
    script.dataset.resourcesUrl = "https://widgets.leadconnectorhq.com/chat-widget/loader.js"
    script.dataset.widgetId = widgetId
    script.async = true
    if (nonce) script.nonce = nonce
    document.body.appendChild(script)

    return () => {
      div.remove()
      script.remove()
    }
  }, [])  // eslint-disable-line react-hooks/exhaustive-deps

  return null
}
