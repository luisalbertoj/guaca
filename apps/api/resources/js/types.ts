/** Amounts travel as strings of minor units (see `Money` in the API); parse them with `BigInt`. */
export type Total = { currency: string; amount_minor: string };

export type AccountBalance = {
    id: string;
    name: string;
    type: string;
    currency: string;
    balance_minor: string;
};

export type Movement = {
    id: string;
    amount_minor: string;
    currency: string;
    occurred_on: string;
    description: string;
    category: string | null;
    account: string;
    is_transfer: boolean;
};

export type CategoryOption = { id: string; name: string; kind: 'gasto' | 'ingreso' };

export type SharedProps = {
    auth: { user: { name: string } | null };
};
