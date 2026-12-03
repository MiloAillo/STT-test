import { useMicVAD, utils } from "@ricky0123/vad-react"
import axios from "axios"
import { LoaderCircle, Mic, Square } from "lucide-react"
import { useState } from "react"


function App() {
  const [STTState, setSTTState] = useState<"idle" | "listening" | "sending">("idle")
  const [STTResult, setSTTResult] = useState<{language: string, text: string} | null>(null)

  const send = async (audio: Float32Array<ArrayBufferLike>) => {
    // 1. Convert Float32Array (16kHz) to WAV ArrayBuffer
    const wavBuffer = utils.encodeWAV(audio)

    // 2. Wrap in a Blob with audio/wav MIME type
    const audioBlob = new Blob([wavBuffer], { type: "audio/wav" })

    // 3. Append as a file with a .wav filename
    const formData = new FormData()
    formData.append("audio", audioBlob, "speech.wav")

    try {
      const res = await axios.post("http://localhost:8000/api/stt", formData)
      
      setSTTResult({
        language: res.data.language,
        text: res.data.text
      })
    } catch (err) {
      console.log(err)
    }
  }

  const vad = useMicVAD({
    // Model (.onnx) and worklet files live in /public, so load them from root.
    baseAssetPath: "/",
    // onnxruntime-web wasm files are copied to /public/ort by vite.config.ts.
    onnxWASMBasePath: "/ort/",
    submitUserSpeechOnPause: true,
    startOnLoad: false,
    onSpeechEnd: async (audio) => {
      vad.pause()

      setSTTState("sending")
      await send(audio)
      setSTTState("idle")
    },
    
  })

  return (
    <div>
        <div className="w-full h-fit flex gap-3 ">
          {STTState === "idle" &&
            <div 
              className="w-12 h-12 bg-white rounded-full flex justify-center items-center"
              onClick={() => {vad.start(); setSTTState("listening")}}
              >
              <Mic className="text-black" />
            </div>
          }
          {STTState === "listening" &&
            <div 
              className="w-12 h-12 bg-white rounded-full flex justify-center items-center"
              onClick={() => {vad.pause();}}
              >
              <Square className="text-black" />
            </div>
          }
          {STTState === "sending" &&
            <div 
              className="w-12 h-12 bg-white rounded-full flex justify-center items-center"
              >
              <LoaderCircle className="text-black animate-spin" />
            </div>
          }
          <div>
            <p className="text-left">STT Language: {STTResult?.language}</p>
            <p className="text-left">STT Text: {STTResult?.text}</p>
          </div>
        </div>
        {/* {vad.loading && "loading..."}
        {vad.errored && `error: ${vad.errored}`}
        {!vad.loading && !vad.errored && (vad.listening ? "listening" : "paused")} */}
    </div>
  )
}

export default App
