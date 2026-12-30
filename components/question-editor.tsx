'use client'

import { useState } from 'react'
import { rpc } from '@/lib/backend'
import { IDEAS, type Question } from '@/lib/game'
import { useAction } from '@/lib/use-room'

export function QuestionEditor({ slot, token, saved, onSaved }: {
  slot: number
  token: string
  saved?: Question
  onSaved: () => void
}) {
  const [editing, setEditing] = useState(false)
  const [prompt, setPrompt] = useState(saved?.prompt ?? '')
  const [options, setOptions] = useState(() => Array.from({ length: 4 }, (_, i) => saved?.options[i] ?? ''))
  const [correct, setCorrect] = useState(saved ? saved.correct - 1 : 0)
  const { busy, error, run } = useAction(onSaved)

  if (saved && !editing) {
    return (
      <section className="card saved">
        <h3>Question {slot}</h3>
        <p dir="auto">{saved.prompt}</p>
        <p className="muted">Right answer: <span dir="auto">{saved.options[saved.correct - 1]}</span></p>
        <button className="quiet" type="button" onClick={() => setEditing(true)}>Edit question {slot}</button>
      </section>
    )
  }

  // Blank options are left out, so the right answer's number is its place among the rest.
  const save = () => run(async () => {
    const filled = options.map((text, i) => ({ text: text.trim(), i })).filter((o) => o.text)
    await rpc('save_question', {
      p_token: token,
      p_slot: slot,
      p_prompt: prompt,
      p_options: filled.map((o) => o.text),
      p_correct: filled.findIndex((o) => o.i === correct) + 1,
    })
    setEditing(false)
  })

  return (
    <form className="card" onSubmit={(e) => { e.preventDefault(); save() }}>
      <h3>Question {slot}</h3>
      <label>
        What do you want to ask?
        <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} maxLength={140} rows={2} required dir="auto" />
      </label>
      <button className="link" type="button"
        onClick={() => setPrompt(IDEAS[(IDEAS.indexOf(prompt) + 1 + (slot - 1) * 5) % IDEAS.length])}>
        Give me an idea
      </button>
      <fieldset>
        <legend>Options. Mark the right one.</legend>
        {options.map((text, i) => (
          <div className="option-field" key={i}>
            <input type="radio" name={`correct-${slot}`} checked={correct === i} onChange={() => setCorrect(i)}
              aria-label={`Option ${i + 1} is right`} />
            <input value={text} maxLength={60} required={i < 2 || i === correct} dir="auto" aria-label={`Option ${i + 1}`}
              placeholder={i < 2 ? `Option ${i + 1}` : `Option ${i + 1} (optional)`}
              onChange={(e) => setOptions(options.map((old, j) => (j === i ? e.target.value : old)))} />
          </div>
        ))}
      </fieldset>
      <button className="primary" disabled={busy}>Save question {slot}</button>
      <p className="error" role="alert">{error}</p>
    </form>
  )
}
