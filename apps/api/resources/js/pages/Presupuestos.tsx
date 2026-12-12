import Empty from '../components/Empty';
import AppLayout from '../layouts/AppLayout';

/** Mirrors the app's budgets tab, which is still an empty state. */
export default function Presupuestos() {
    return (
        <AppLayout>
            <h1 className="tipo-titulo-lg">Presupuestos</h1>
            <Empty>Todavía no tienes presupuestos. Pronto podrás armar el plan del mes.</Empty>
        </AppLayout>
    );
}
