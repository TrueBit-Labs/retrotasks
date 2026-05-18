import { useState, useEffect } from "react"
import { Storage } from "@plasmohq/storage"
import { Eye, EyeOff, Settings, LogOut } from "lucide-react"
import "./style.css"

const storage = new Storage()

function IndexPopup() {
  const [isVisible, setIsVisible] = useState(true)
  const [user, setUser] = useState<any>(null)

  useEffect(() => {
    storage.get("retrobar_visible").then(v => {
      if (v !== undefined) setIsVisible(v as boolean)
    })
    storage.get("firebase_user").then(u => {
      setUser(u)
    })
  }, [])

  const toggleVisibility = async () => {
    const next = !isVisible
    setIsVisible(next)
    await storage.set("retrobar_visible", next)
    // Notify content scripts
    const tabs = await chrome.tabs.query({})
    tabs.forEach(tab => {
      if (tab.id) {
        chrome.tabs.sendMessage(tab.id, { type: "TOGGLE_VISIBILITY", visible: next }).catch(() => {})
      }
    })
  }

  return (
    <div className="w-64 bg-neutral-900 text-white font-mono p-4">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-sm font-bold lowercase tracking-tight">retrotasks</h1>
        <div className="flex gap-2">
           <button className="p-1.5 hover:bg-neutral-800 rounded text-neutral-400">
             <Settings size={14} />
           </button>
        </div>
      </div>

      <div className="space-y-4">
        <div className="bg-neutral-800 p-3 rounded-lg">
           <div className="text-[10px] text-neutral-500 uppercase font-bold mb-1">Status</div>
           <div className="flex items-center justify-between">
              <span className="text-xs">{isVisible ? "Bar is visible" : "Bar is hidden"}</span>
              <button 
                onClick={toggleVisibility}
                className={`p-1.5 rounded-md transition-colors ${isVisible ? "bg-red-900/30 text-red-400 hover:bg-red-900/50" : "bg-green-900/30 text-green-400 hover:bg-green-900/50"}`}
              >
                {isVisible ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
           </div>
        </div>

        {user ? (
          <div className="bg-neutral-800 p-3 rounded-lg flex items-center justify-between">
            <div className="min-w-0">
               <div className="text-[10px] text-neutral-500 uppercase font-bold">Logged in as</div>
               <div className="text-xs truncate">{user.email}</div>
            </div>
            <button className="p-1.5 text-neutral-400 hover:text-white">
               <LogOut size={14} />
            </button>
          </div>
        ) : (
          <div className="bg-blue-600/10 border border-blue-500/20 p-3 rounded-lg text-center">
             <p className="text-[10px] text-blue-400 mb-2">Login on the web app to sync tasks</p>
             <a 
              href="http://localhost:9001" 
              target="_blank"
              className="text-[10px] font-bold uppercase tracking-widest text-blue-400 hover:text-blue-300"
             >
               Open Web App
             </a>
          </div>
        )}
      </div>

      <footer className="mt-6 text-center">
         <p className="text-[9px] text-neutral-600 uppercase tracking-widest">v0.0.1 • by retro</p>
      </footer>
    </div>
  )
}

export default IndexPopup
