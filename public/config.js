// Configuração do simulado. A chave abaixo é a "publishable" do Supabase:
// ela é feita para ficar pública na página. O banco só aceita as funções
// do arquivo supabase/schema.sql, e as do avaliador exigem o PIN.
window.APP = {
  supabaseUrl: 'https://fmhqvngtbhfbffjqkrsj.supabase.co',
  supabaseChave: 'sb_publishable_CRVQ29mbdbK_axifig8shA_l0GHWdFl',

  titulo: 'Simulado TAF',
  subtitulo: 'PM e CBM · Maranhão',
  logos: ['logos/1-pm.png', 'logos/2-cbm.webp'],
  corridaMinutos: 12,

  // Índices do edital (valem 100 pontos). Se mudar os ids, mude também
  // a função _campo_valido em supabase/schema.sql.
  provas: {
    M: {
      nome: 'Masculina',
      corridaDistancia: 2200,
      exercicios: [
        { id: 'meio_sugado', nome: 'Meio-sugado', tipo: 'reps', tempo: 60, minimo: 25 },
        { id: 'abdominal', nome: 'Abdominal remador', tipo: 'reps', tempo: 60, minimo: 35 },
        { id: 'barra', nome: 'Barra fixa', tipo: 'reps', tempo: 0, minimo: 4 },
      ],
    },
    F: {
      nome: 'Feminina',
      corridaDistancia: 1900,
      exercicios: [
        { id: 'meio_sugado', nome: 'Meio-sugado', tipo: 'reps', tempo: 60, minimo: 20 },
        { id: 'abdominal', nome: 'Abdominal remador', tipo: 'reps', tempo: 60, minimo: 25 },
        { id: 'isometria', nome: 'Barra isométrica', tipo: 'segundos', minimo: 15 },
      ],
    },
  },
};
