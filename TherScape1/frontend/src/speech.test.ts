import { describe, expect, it } from 'vitest'
import { HELPLINE_NOTE } from './api'
import { rankVoices, speakable } from './speech'
import { transcript } from './voice'

describe('what a normal reply reads aloud', () => {
  it.each([
    'Please see https://example.org/help.',
    'Read more at www.example.org.',
    'Try findahelpline.com today.',
    'Call Tele-MANAS on 14416.',
    'You can ring 1-800-891-4416 any time.',
    'In an emergency, dial 112.',
    'Their number is +91 98765 43210.',
    'Call (022) 2754 6669 if you like.',
  ])('leaves out %s', (sentence) => {
    expect(speakable(`That sounds hard. ${sentence} I am here.`)).toEqual(['That sounds hard.', 'I am here.'])
  })

  it('leaves out the helpline line that follows a crisis', () => {
    expect(speakable(`How was your day? ${HELPLINE_NOTE}`)).toEqual(['How was your day?'])
  })

  it.each([
    'Try the 5-4-3-2-1 exercise.',
    'Breathe in for 4-7-8 counts.',
    'Walk 10,000 steps, or just 15 minutes.',
    'Since 2024 you have come far.',
  ])('keeps %s', (sentence) => {
    expect(speakable(sentence)).toEqual([sentence])
  })
})

describe('choosing a voice', () => {
  const voice = (name: string, lang = 'en-US') => ({ name, lang })

  it('puts natural English voices first and leaves other languages out', () => {
    const ranked = rankVoices([
      voice('Microsoft David'), voice('Google Deutsch', 'de-DE'), voice('Microsoft Zira'),
      voice('Google UK English Female', 'en-GB'), voice('Microsoft Aria Online (Natural)'),
    ])
    expect(ranked.map((v) => v.name)).toEqual(
      ['Microsoft Aria Online (Natural)', 'Google UK English Female', 'Microsoft Zira', 'Microsoft David'])
  })

  it('offers what there is when nothing is English', () => {
    expect(rankVoices([voice('Lekha', 'hi-IN')])).toHaveLength(1)
  })
})

describe('the words heard', () => {
  it('joins separate parts', () => {
    expect(transcript(['I had', ' a long day '])).toBe('I had a long day')
  })

  it('does not repeat parts that grow', () => {
    expect(transcript(['I', 'I had', 'I had a long day'])).toBe('I had a long day')
  })
})
