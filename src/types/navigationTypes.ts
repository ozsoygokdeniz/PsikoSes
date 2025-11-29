export type RootStackParamList = {
  Record: undefined;
  Player: {
    filePath: string;
    /**
     * Kayıt süresi milisaniye cinsinden (isteğe bağlı, sadece bilgi amaçlı)
     */
    durationMs?: number;
  };
};
