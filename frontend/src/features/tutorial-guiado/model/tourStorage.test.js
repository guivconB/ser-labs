import {
  TOUR_VERSION,
  getTourState,
  getTourStorageKey,
  hasSeenTour,
  isTourDisabled,
  resetTourState,
  saveTourState,
  setTourDisabled,
} from './tourStorage.js';

describe('tourStorage (#28)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('separa estado por usuário e versão do tour', () => {
    expect(hasSeenTour(1)).toBe(false);

    saveTourState(1, { concluido: true });
    expect(hasSeenTour(1)).toBe(true);
    expect(hasSeenTour(2)).toBe(false);
    expect(getTourState(1)).toMatchObject({
      concluido: true,
      pulado: false,
      versao: TOUR_VERSION,
    });

    // Versão antiga é ignorada
    window.localStorage.setItem(
      getTourStorageKey(3),
      JSON.stringify({ concluido: true, versao: '0.9' }),
    );
    expect(hasSeenTour(3)).toBe(false);

    resetTourState(1);
    expect(hasSeenTour(1)).toBe(false);

    setTourDisabled(1, true);
    expect(isTourDisabled(1)).toBe(true);
    expect(hasSeenTour(1)).toBe(true);

    setTourDisabled(1, false);
    expect(isTourDisabled(1)).toBe(false);
  });
});
