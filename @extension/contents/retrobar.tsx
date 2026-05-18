import type { PlasmoCSConfig, PlasmoGetStyle } from "plasmo"
import { useState, useEffect, useRef, useMemo } from "react"
import { Play, Pause, Search, Minimize2, Maximize2, X, GripVertical } from "lucide-react"
import styleText from "data-text:../style.css"

export const config: PlasmoCSConfig = {
  matches: ["<all_urls>"]
}

export const getStyle: PlasmoGetStyle = () => {
  const style = document.createElement("style")
  style.textContent = styleText
  return style
}

import { Storage } from "@plasmohq/storage"
import type { Task } from "../lib/objects/Task"
import type { Project } from "../lib/objects/Project"

const storage = new Storage()

const RetroBar = () => {
  const [isVisible, setIsVisible] = useState(false)
  const [isMinimized, setIsMinimized] = useState(false)
  const [isTimerActive, setIsTimerActive] = useState(false)
  const [elapsedTime, setElapsedTime] = useState(0)
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedTask, setSelectedTask] = useState<Task | null>(null)
  const [tasks, setTasks] = useState<Task[]>([])
  const [projects, setProjects] = useState<Project[]>([])
  const [position, setPosition] = useState({ x: 20, y: 20 })
  const [isDragging, setIsDragging] = useState(false)
  const [user, setUser] = useState<any>(null)
  const [showResults, setShowResults] = useState(false)

  useEffect(() => {
    // Sync with storage
    const loadSettings = async () => {
      const v = await storage.get("retrobar_visible")
      if (v !== undefined) setIsVisible(v as boolean)
      
      const u = await storage.get("firebase_user")
      console.log("[RetroBar CS] Loaded user from storage:", u)
      setUser(u)
    }
    loadSettings()

    const unsubVisible = storage.watch({
      retrobar_visible: (c) => {
        console.log("[RetroBar CS] Visibility changed:", c.newValue)
        setIsVisible(c.newValue as boolean)
      }
    })
    
    const unsubUser = storage.watch({
      firebase_user: (c) => {
        console.log("[RetroBar CS] User changed:", c.newValue)
        setUser(c.newValue)
      }
    })

    return () => {
      unsubVisible()
      unsubUser()
    }
  }, [])

  useEffect(() => {
    if (user?.uid) {
      console.log("[RetroBar CS] Requesting data from background script")
      
      chrome.runtime.sendMessage({ type: "GET_TASKS" }, (t) => {
        if (t) {
          console.log("[RetroBar CS] Received tasks from background:", t.length)
          setTasks(t)
        }
      })

      chrome.runtime.sendMessage({ type: "GET_PROJECTS" }, (p) => {
        if (p) {
          console.log("[RetroBar CS] Received projects from background:", p.length)
          setProjects(p)
        }
      })
    }
  }, [user])

  useEffect(() => {
    // Initial state from background
    chrome.runtime.sendMessage({ type: "GET_TIMER_STATE" }, (response) => {
      if (response) {
        setIsTimerActive(response.isActive)
        setElapsedTime(response.seconds)
        if (response.taskId && tasks.length > 0) {
          const task = tasks.find(t => t.id === response.taskId)
          if (task) setSelectedTask(task)
        }
      }
    })
  }, [tasks])

  useEffect(() => {
    let interval: NodeJS.Timeout
    if (isTimerActive) {
      interval = setInterval(() => {
        setElapsedTime(prev => prev + 1)
      }, 1000)
    }
    return () => clearInterval(interval)
  }, [isTimerActive])

  const filteredTasks = tasks.filter(t => 
    t.text.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const handleTaskSelect = (task: Task) => {
    console.log("[RetroBar CS] Task selected:", task.id, task.text)
    setSelectedTask(task)
    setSearchQuery("")
    setShowResults(false)
    setElapsedTime(0)
  }

  const toggleTimer = async () => {
    if (!user || !selectedTask) return
    
    const nextState = !isTimerActive
    
    if (nextState) {
      await chrome.runtime.sendMessage({ 
        type: "START_TIMER", 
        taskId: selectedTask.id,
        elapsedSeconds: elapsedTime 
      })
      setIsTimerActive(true)
    } else {
      const response = await chrome.runtime.sendMessage({ type: "PAUSE_TIMER" })
      setElapsedTime(0)
      setIsTimerActive(false)
    }
  }

  const projectColor = useMemo(() => {
    if (!selectedTask || !selectedTask.projectId) return "#facc15" // Default yellow
    const project = projects.find(p => p.id === selectedTask.projectId)
    return project?.color || "#facc15"
  }, [selectedTask, projects])

  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600)
    const m = Math.floor((seconds % 3600) / 60)
    const s = seconds % 60
    return `${h > 0 ? h + ":" : ""}${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`
  }

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return
    setIsDragging(true)
    const startX = e.clientX - position.x
    const startY = e.clientY - position.y

    const handleMouseMove = (moveEvent: MouseEvent) => {
      setPosition({
        x: moveEvent.clientX - startX,
        y: moveEvent.clientY - startY
      })
    }

    const handleMouseUp = () => {
      setIsDragging(false)
      document.removeEventListener("mousemove", handleMouseMove)
      document.removeEventListener("mouseup", handleMouseUp)
    }

    document.addEventListener("mousemove", handleMouseMove)
    document.addEventListener("mouseup", handleMouseUp)
  }

  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setShowResults(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  if (!isVisible || !user) return null

  return (
    <div 
      ref={containerRef}
      className="fixed z-[2147483647] font-mono select-none"
      style={{ 
        left: `${position.x}px`, 
        top: `${position.y}px`,
        cursor: isDragging ? "grabbing" : "default"
      }}
    >
      <div className={`
        bg-neutral-900 border border-neutral-800 rounded-lg shadow-2xl flex items-center transition-all duration-300
        ${isMinimized ? "px-3 py-2 w-fit" : "px-4 py-2 w-[350px]"}
      `}>
        {/* Drag Handle */}
        <div 
          onMouseDown={handleMouseDown}
          className="cursor-grab active:cursor-grabbing p-1 hover:bg-neutral-800 rounded mr-2 text-neutral-500"
        >
          <GripVertical size={14} />
        </div>

        {isMinimized ? (
          <div className="flex items-center gap-3">
            <div 
              className={`w-3 h-3 rounded-full ${isTimerActive ? "animate-pulse" : ""}`} 
              style={{ backgroundColor: projectColor }}
            />
            <span className="text-white text-xs font-bold">{formatTime(elapsedTime)}</span>
            <button 
              onClick={() => setIsMinimized(false)}
              className="text-neutral-500 hover:text-white"
            >
              <Maximize2 size={12} />
            </button>
          </div>
        ) : (
          <div className="flex-1 flex items-center gap-3">
            <div className="flex-1 min-w-0">
               {selectedTask ? (
                 <div className="flex items-center gap-2 group relative">
                   <div 
                    className={`w-2.5 h-2.5 rounded-full ${isTimerActive ? "animate-pulse" : ""}`} 
                    style={{ backgroundColor: projectColor }}
                   />
                   <span className="text-white text-xs truncate font-bold flex-1">{selectedTask.text}</span>
                   <button 
                    onClick={() => { setSelectedTask(null); setIsTimerActive(false); setElapsedTime(0); }}
                    className="opacity-0 group-hover:opacity-100 text-neutral-500 hover:text-white"
                   >
                     <X size={10} />
                   </button>
                 </div>
               ) : (
                 <div className="relative">
                   <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-neutral-500" />
                   <input 
                    type="text"
                    placeholder="Select task..."
                    value={searchQuery}
                    onFocus={() => setShowResults(true)}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    data-lpignore="true"
                    data-bwignore="true"
                    className="w-full bg-neutral-800 border-none outline-none text-[10px] text-white pl-7 pr-2 py-1 rounded"
                   />
                   {showResults && (
                     <div className="absolute top-full left-0 right-0 mt-1 bg-neutral-900 border border-neutral-800 rounded shadow-xl max-h-40 overflow-auto z-10">
                        {filteredTasks.map(t => (
                          <div 
                            key={t.id}
                            onMouseDown={(e) => {
                              e.preventDefault()
                              e.stopPropagation()
                              handleTaskSelect(t)
                            }}
                            className="px-2 py-1.5 hover:bg-neutral-800 text-[10px] text-white cursor-pointer truncate"
                          >
                            {t.text}
                          </div>
                        ))}
                        {filteredTasks.length === 0 && (
                          <div className="px-2 py-1.5 text-[10px] text-neutral-500">No tasks found</div>
                        )}
                     </div>
                   )}
                 </div>
               )}
            </div>

            <div className="flex items-center gap-2">
               <span className="text-white text-[10px] font-bold min-w-[45px] text-right">{formatTime(elapsedTime)}</span>
               <button 
                onClick={toggleTimer}
                disabled={!selectedTask}
                className={`p-1.5 rounded-full transition-colors ${!selectedTask ? "opacity-50 cursor-not-allowed bg-neutral-700" : isTimerActive ? "bg-amber-500 hover:bg-amber-600 text-white" : "bg-green-600 hover:bg-green-700 text-white"}`}
               >
                 {isTimerActive ? <Pause size={12} /> : <Play size={12} />}
               </button>
               <button 
                onClick={() => setIsMinimized(true)}
                className="text-neutral-500 hover:text-white"
               >
                 <Minimize2 size={12} />
               </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default RetroBar
