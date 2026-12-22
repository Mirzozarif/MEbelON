import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform, Share } from 'react-native';

/** Opens a print-ready HTML document; on iOS/Android it is converted to a PDF file and shared. */
export async function exportHtmlToPdf(html: string): Promise<'shared' | 'printed' | 'unavailable'> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') {
      const popup = window.open('', '_blank', 'width=900,height=720');
      if (popup) {
        popup.document.open();
        popup.document.write(html);
        popup.document.close();
        popup.focus();
        setTimeout(() => {
          try {
            popup.print();
          } catch {
            // The print dialog may be blocked by browser settings; the document is still open.
          }
        }, 350);
        return 'printed';
      }
    }
    return 'unavailable';
  }
  const { uri } = await Print.printToFileAsync({ html, width: 595, height: 842 });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { UTI: 'com.adobe.pdf', mimeType: 'application/pdf', dialogTitle: 'MEbelON PDF' });
    return 'shared';
  }
  return 'unavailable';
}

/** Native share sheet on phones; Web Share API or clipboard on web. */
export async function shareTextMessage(title: string, message: string): Promise<'shared' | 'copied' | 'unavailable'> {
  if (Platform.OS === 'web') {
    const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { share?: (data: { title: string; text: string }) => Promise<void> }) : undefined;
    if (nav?.share) {
      try {
        await nav.share({ title, text: message });
        return 'shared';
      } catch {
        // user cancelled or share is blocked: fall through to clipboard
      }
    }
    try {
      if (nav?.clipboard?.writeText) {
        await nav.clipboard.writeText(message);
        return 'copied';
      }
    } catch {
      return 'unavailable';
    }
    return 'unavailable';
  }
  const result = await Share.share({ title, message });
  return result.action === Share.dismissedAction ? 'unavailable' : 'shared';
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
