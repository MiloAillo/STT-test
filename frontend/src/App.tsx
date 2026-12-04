import { useMicVAD, utils } from "@ricky0123/vad-react"
import axios from "axios"
import { LoaderCircle, Mic, Square } from "lucide-react"
import { useEffect, useRef, useState } from "react"


function App() {
  const inputRef = useRef<HTMLInputElement>(null)

  const [STTState, SetSTTState] = useState<"idle" | "listening" | "sending">("idle")
  const [STTResult, SetSTTResult] = useState<{language: string, text: string} | null>(null)
  const [TTSResult, SetTTSResult] = useState<{confidence: string, duration: string, text_answer: string, audio_base64: string} | null>(null)
  const [SendButton, SetSendButton] = useState(false)
  const [processingTTS, setProcessingTTS] = useState(false)

  useEffect(() => {
    if (STTResult?.text && inputRef.current) {
      inputRef.current.value = STTResult.text
    }

    changeSendButton()
  }, [STTResult])

  const changeSendButton = () => {
    if (inputRef.current && inputRef.current.value && inputRef.current.value !== "") SetSendButton(true)
    else SetSendButton(false)
  }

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
      
      SetSTTResult({
        language: res.data.language,
        text: res.data.text
      })
    } catch (err) {
      console.log(err)
    }
  }

  const sendText = async () => {
    if (!(inputRef.current && inputRef.current.value && inputRef.current.value !== "")) return

    setProcessingTTS(true)

    try {
      const res = await axios.post("http://localhost:8000/api/answer", {
        question: inputRef.current.value
      })

      SetTTSResult(res.data)
    } catch (err) {
      console.log(err)
    }

    setProcessingTTS(false)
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

      SetSTTState("sending")
      await send(audio)
      SetSTTState("idle")
    },
    
  })

  return (
    <div>
        <div className="w-full h-fit flex gap-3 ">
          {STTState === "idle" &&
            <div 
              className="w-12 h-12 bg-white rounded-full flex justify-center items-center"
              onClick={() => {vad.start(); SetSTTState("listening")}}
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
            {/* <p className="text-left">STT Text: {STTResult?.text}</p> */}
          </div>
        </div>
        <div>
          <p>Text:</p>
          <input type="text" ref={inputRef} onChange={() => changeSendButton()} />
          {SendButton && !processingTTS &&  <p className="text-blue-500 underline" onClick={sendText}>Send</p>}
          {processingTTS && <p>Sending...</p>}

          {TTSResult && <div className="mt-5">
            <p>Confidence: {TTSResult?.confidence}</p>
            <p>Text: {TTSResult?.text_answer}</p>
            <p>Audio Duration: {TTSResult?.duration}</p>
            <p>Audio: <audio controls autoPlay src={`data:audio/mpeg;base64,${TTSResult?.audio_base64}`}></audio></p>
          </div>}
        </div>
    </div>
  )
}

export default App
