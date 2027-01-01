import { describe, expect, it } from 'vitest';
import { badgetColor, ROTULO_PAPEL } from './papeis-ui';

describe('papeis-ui', () => {
  it('badgetColor cobre todos os papéis rotulados', () => {
    for (const nome of Object.keys(ROTULO_PAPEL)) {
      expect(badgetColor(nome)).not.toBe(
        'bg-muted text-muted-foreground border-border',
      );
    }
  });

  it('badgetColor usa fallback para papel desconhecido', () => {
    expect(badgetColor('DESCONHECIDO')).toBe(
      'bg-muted text-muted-foreground border-border',
    );
  });

  it('trata SUPERVISOR e SUPERVISOR OBRAS como papéis-espelho', () => {
    expect(ROTULO_PAPEL.SUPERVISOR).toBe('Supervisor de Obras');
    expect(ROTULO_PAPEL['SUPERVISOR OBRAS']).toBe('Supervisor de Obras');
    expect(badgetColor('SUPERVISOR')).toBe(badgetColor('SUPERVISOR OBRAS'));
  });
});
