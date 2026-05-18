import { auth } from "./lib/services/firebase"
import { signInWithCustomToken } from "firebase/auth"
import { Storage } from "@plasmohq/storage"
import { ExtensionTaskService } from "./lib/services/ExtensionTaskService"
import { ExtensionProjectService } from "./lib/services/ExtensionProjectService"

const storage = new Storage()

// Global timer state
let timerInterval: NodeJS.Timeout | null = null
let currentTaskId: string | null = null
let startTime: number | null = null
let totalElapsed: number = 0

// Listen for messages from content scripts
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log("[RetroBar BG] Received message:", message.type)
  
  if (message.type === "AUTH_TOKEN") {
    handleAuthToken(message)
    return true
  }

  if (message.type === "GET_TASKS") {
    handleGetTasks(sendResponse)
    return true
  }

  if (message.type === "GET_PROJECTS") {
    handleGetProjects(sendResponse)
    return true
  }

  if (message.type === "START_TIMER") {
    handleStartTimer(message, sendResponse)
    return true
  }

  if (message.type === "PAUSE_TIMER") {
    handlePauseTimer(sendResponse)
    return true
  }

  if (message.type === "GET_TIMER_STATE") {
    const sessionTime = startTime ? Math.floor((Date.now() - startTime) / 1000) : 0
    sendResponse({ 
      isActive: !!timerInterval, 
      taskId: currentTaskId, 
      seconds: totalElapsed + sessionTime
    })
    return true
  }
})

async function handleAuthToken(message: { token: string, uid: string, email?: string }) {
  try {
    console.log("[RetroBar BG] Handling auth token for UID:", message.uid)
    await storage.set("firebase_token", message.token)
    await storage.set("firebase_user", { uid: message.uid, email: message.email })
    
    // Authenticate background script Firebase instance
    await signInWithCustomToken(auth, message.token)
    console.log("[RetroBar BG] Auth successful and data stored")
  } catch (error) {
    console.error("[RetroBar BG] Auth error in background:", error)
  }
}

async function handleGetTasks(sendResponse: (response: any) => void) {
  try {
    const user = await storage.get<any>("firebase_user")
    if (!user?.uid) {
      sendResponse([])
      return
    }
    const taskService = new ExtensionTaskService(user.uid)
    const tasks = await taskService.getAllTasks()
    sendResponse(tasks)
  } catch (error) {
    console.error("[RetroBar BG] Failed to fetch tasks:", error)
    sendResponse([])
  }
}

async function handleGetProjects(sendResponse: (response: any) => void) {
  try {
    const user = await storage.get<any>("firebase_user")
    if (!user?.uid) {
      sendResponse([])
      return
    }
    const projectService = new ExtensionProjectService(user.uid)
    const projects = await projectService.getAllProjects()
    sendResponse(projects)
  } catch (error) {
    console.error("[RetroBar BG] Failed to fetch projects:", error)
    sendResponse([])
  }
}

async function handleStartTimer(message: any, sendResponse: (response: any) => void) {
  currentTaskId = message.taskId
  startTime = Date.now()
  totalElapsed = message.elapsedSeconds || 0
  
  if (timerInterval) clearInterval(timerInterval)
  timerInterval = setInterval(() => {
    // Background tick
  }, 1000)

  try {
    const user = await storage.get<any>("firebase_user")
    if (user?.uid) {
      const taskService = new ExtensionTaskService(user.uid)
      await taskService.startTimer(message.taskId)
    }
  } catch (error) {
    console.error("[RetroBar BG] Failed to start timer in Firestore:", error)
  }
  
  sendResponse({ success: true })
}

async function handlePauseTimer(sendResponse: (response: any) => void) {
  if (timerInterval) {
    clearInterval(timerInterval)
    timerInterval = null
  }
  const sessionTime = startTime ? Math.floor((Date.now() - startTime) / 1000) : 0
  const finalElapsed = totalElapsed + sessionTime
  const taskId = currentTaskId

  try {
    const user = await storage.get<any>("firebase_user")
    if (user?.uid && taskId) {
      const taskService = new ExtensionTaskService(user.uid)
      // Increment only by the session time to avoid double counting
      await taskService.pauseTimer(taskId, sessionTime)
    }
  } catch (error) {
    console.error("[RetroBar BG] Failed to pause timer in Firestore:", error)
  }
  
  startTime = null
  totalElapsed = 0
  currentTaskId = null
  sendResponse({ finalElapsed })
}

export {}
