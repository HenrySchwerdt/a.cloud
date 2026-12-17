import { enEditorCmdDeck } from './editorCmdDeck'
import { enEditorCmdSheet } from './editorCmdSheet'
import { enEditorCmdA } from './editorCmdA'
import { enEditorCmdB } from './editorCmdB'

export const enEditorCommands = { ...enEditorCmdA, ...enEditorCmdB, ...enEditorCmdSheet, ...enEditorCmdDeck }
