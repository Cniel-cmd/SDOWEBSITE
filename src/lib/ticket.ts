import { Ticket } from '../types';

export function getAcronym(dept: string) {
  return (dept || '')
    .toUpperCase()
    .split(/[^A-Z0-9]+/)
    .filter(Boolean)
    .filter(w => !['OF', 'THE', 'AND', '&'].includes(w))
    .map(w => w[0])
    .join('');
}

export function formatTicket(ticket: Ticket) {
  const acro = getAcronym(ticket.department || '');
  return `${acro}${ticket.ticketNumber}`;
}

export default formatTicket;
