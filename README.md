# NYC · Linha 1 — por cima e por baixo

Simulação automática de uma carruagem da Linha 1 do metro de Nova Iorque, com duas vistas sincronizadas:

- **Por cima**: rua, prédios e via de viaduto (Bronx);
- **Por baixo**: túnel azulejado com canalizações (Manhattan).

A carruagem acelera, trava, para em cada estação, abre e fecha portas, regista entradas/saídas de passageiros e muda automaticamente de nível ao cruzar o rio Harlem (entre 125 St e 137 St).

## Como abrir

Abrir `index.html` no browser. Não há dependências, build nem servidor.

## Controlos

| Controlo | Função |
| --- | --- |
| Iniciar / Pausar / Reiniciar | Arranca, pausa ou reinicia o serviço |
| Próxima estação | Avança imediatamente para a paragem seguinte |
| 0,5× / 1× / 2× / 4× | Velocidade da simulação |
| Vista: Ambas / Por cima / Por baixo | Escolhe o enquadramento |
| Som das portas | Avisos sonoros gerados com WebAudio |
| `Espaço`, `N`, `+`, `−` | Atalhos de teclado |

## Ficheiros

- `index.html` — estrutura da página
- `css/estilo.css` — cenário, carruagem e interface
- `js/app.js` — dados das estações, máquina de estados e automatização

Distâncias e tempos estão simplificados para fins de demonstração.
