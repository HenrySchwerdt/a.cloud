import { sendBinaryVoid } from './xsrf'

export function sendPicture(url: string, file: File): Promise<void> {
  return sendBinaryVoid(url, file)
}
