import { companyInfo } from '../data/companyInfo';

export function waLink(text) {
  return `https://wa.me/${companyInfo.whatsappNumber}?text=${encodeURIComponent(text)}`;
}
