import type { CardDesign } from '@/lib/member';

// What a member card holds, without the 3D view, so that every page can use it on the server too.

export type Reward = {
  id: string;
  name: string;
  description: string;
  image: string;
  model: string;
  points: number;
  minCards: number;
  cardsSince: number;
  claimed: boolean;
  claimStatus: 'menunggu' | 'diserahkan' | null;
  stockLeft: number | null;
  missingPoints: number;
  missingCards: number;
  canClaim: boolean;
};
export type PublicCard = {
  member: { code: string; name: string; status: string; joinedAt: string };
  stampCount: number;
  current: { no: number; stamps: { at: string; points: number }[] };
  fullCards: number;
  vouchers: { id: string; type: 'potongan' | 'minuman'; expiresAt: string }[];
  points: number;
  pointsExpireAt: string | null;
  year: number;
  rewards: Reward[];
  history: { at: string; name: string; points: number; status: 'menunggu' | 'diserahkan' }[];
  rules: {
    minDrinkPrice: number;
    stampRule: string;
    voucherDiscount: number;
    freeDrinkMax: number;
    voucherMonths: number;
    pointsExpireMonths: number;
  };
  design: CardDesign;
  referral?: {
    inviteCode: string;
    invited: number;
    waiting: number;
    active: number;
    toNextDrink: number;
    rewardsLeftThisMonth: number;
    title: string;
    nextTitle: { name: string; friendsLeft: number } | null;
  };
};

/** The card opened last on this device, for the button in the 3D café. */
export const TOKEN_KEY = 'ws-member-token';
export const cardFace = (card: PublicCard) => ({
  name: card.member.name,
  code: card.member.code,
  cardNo: card.current.no,
  stamps: card.current.stamps,
});
