import type { LevelData } from '../core/types';
import data from '../levels/levels.json';
import { DRAWN } from '../levels/drawn';
import { HOLI_DRAWN } from '../levels/drawnHoli';

export const LEVELS = data as LevelData[];

const HI_WORDS: Record<string, string> = {
  Rangoli: 'रंगोली', Mandala: 'मंडल', Pookalam: 'पूकलम', 'Blue pottery': 'नीली पॉटरी',
  Laddoo: 'लड्डू', 'Besan laddoo': 'बेसन लड्डू', Phool: 'फूल', Tarbooz: 'तरबूज़', Patang: 'पतंग', 'Cutting chai': 'कटिंग चाय', Aam: 'आम',
  Diya: 'दीया', Kamal: 'कमल', 'Mor pankh': 'मोर पंख', Rocket: 'रॉकेट', Billi: 'बिल्ली',
  'Auto-rickshaw': 'ऑटो-रिक्शा', Kettuvallam: 'केट्टुवल्लम', Haathi: 'हाथी', Lighthouse: 'लाइटहाउस',
  Sushi: 'सुशी', 'Cricket bat': 'क्रिकेट बैट', Jharokha: 'झरोखा', 'Chaat cart': 'चाट का ठेला',
  'Film reel': 'फ़िल्म रील', 'Mango tree': 'आम का पेड़',
  'Pongal pot': 'पोंगल पानई', Karumbu: 'गन्ना', Kolam: 'कोलम', Gujiya: 'गुजिया', 'Gulaal thali': 'गुलाल की थाली',
  Gubbare: 'गुब्बारे', 'Chaand sitara': 'चाँद सितारा', Fanoos: 'फ़ानूस', 'Sheer khurma': 'शीर ख़ुरमा',
  'Onam pookalam': 'ओणम पूकलम', 'Chundan vallam': 'चुंडन वल्लम', Sadya: 'सद्या', 'Akash kandil': 'आकाश कंदील',
  Phuljhadi: 'फुलझड़ी', 'Diwali rangoli': 'दिवाली रंगोली', 'Christmas tree': 'क्रिसमस ट्री', Gift: 'तोहफ़ा', 'Plum cake': 'प्लम केक',
  ...Object.fromEntries([...DRAWN, ...HOLI_DRAWN].map((p) => [p.name, p.hi])),
};

/** Level name in the player's language. Pattern names end in a number ("Rangoli 4"). */
export function levelName(level: LevelData, lang: 'en' | 'hi'): string {
  if (lang === 'en') return level.name;
  const m = level.name.match(/^(.*?)( \d+)?$/);
  const base = m?.[1] ?? level.name;
  return (HI_WORDS[base] ?? base) + (m?.[2] ?? '');
}
