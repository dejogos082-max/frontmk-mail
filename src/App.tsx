import { motion } from 'framer-motion';
export default function App() {
  return <main className="app-shell"><motion.section className="welcome-panel" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28 }}>
    <div className="brand-mark" aria-hidden="true">FM</div><p className="eyebrow">FRONTMK MAIL</p><h1>Sua caixa de entrada.</h1>
    <p className="welcome-copy">A nova interface está sendo preparada. A integração com o serviço de e-mail será feita após a migração segura do backend existente.</p><span className="status-pill"><span /> Estrutura inicial</span>
  </motion.section></main>;
}
