// AeroLab v0.4 - Laboratorio IMU MPU6050 en banco (compatible ESP32-C3 SuperMini y ESP32 clásico)
// Configura filtro digital interno DLPF a 44 Hz para rechazar vibraciones de motor brushed,
// calibra bias del giroscopio en reposo y grafica actitud + corrección PD simulada en Serial Plotter.
// NO conecta motor; verifica el signo de corrección antes de integrar cualquier lazo real.
#include <Wire.h>
#include <math.h>

#if CONFIG_IDF_TARGET_ESP32C3
  // Pinout unificado con RX.ino en ESP32-C3 SuperMini
  const int PIN_SDA = 1;
  const int PIN_SCL = 10;
#else
  // ESP32 DevKit clásico en banco
  const int PIN_SDA = 21;
  const int PIN_SCL = 22;
#endif

const uint8_t MPU_ADDR = 0x68;
float biasGx = 0.0f, biasGy = 0.0f;
float roll = 0.0f, pitch = 0.0f;
uint32_t prevUs = 0;

bool writeReg(uint8_t reg, uint8_t val) {
  Wire.beginTransmission(MPU_ADDR);
  Wire.write(reg);
  Wire.write(val);
  return Wire.endTransmission() == 0;
}

bool readRegs(uint8_t startReg, uint8_t* buf, size_t len) {
  Wire.beginTransmission(MPU_ADDR);
  Wire.write(startReg);
  if (Wire.endTransmission(false) != 0) return false;
  if (Wire.requestFrom(int(MPU_ADDR), int(len)) != int(len)) return false;
  for (size_t i = 0; i < len; i++) buf[i] = Wire.read();
  return true;
}

bool readImuRaw(int16_t* v) {
  uint8_t raw[14];
  if (!readRegs(0x3B, raw, 14)) return false;
  for (int i = 0; i < 7; i++) {
    v[i] = int16_t((uint16_t(raw[2 * i]) << 8) | raw[2 * i + 1]);
  }
  return true;
}

void setup() {
  Serial.begin(115200);
  delay(600); // Espera enumeración USB CDC en ESP32-C3
  Wire.begin(PIN_SDA, PIN_SCL, 400000);

  uint8_t who = 0;
  if (!readRegs(0x75, &who, 1) || !writeReg(0x6B, 0x01)) {
    while (true) {
      Serial.printf("ERROR: IMU no responde en 0x68 (SDA=%d, SCL=%d)\n", PIN_SDA, PIN_SCL);
      delay(1500);
    }
  }
  // Configuración explícita contra ruido mecánico:
  // 0x1A CONFIG = 0x03 -> DLPF 44 Hz (crítico ante vibración de motor 8520)
  // 0x1B GYRO_CONFIG = 0x00 -> ±250 deg/s (131 LSB/deg/s)
  // 0x1C ACCEL_CONFIG = 0x00 -> ±2 g (16384 LSB/g)
  writeReg(0x1A, 0x03);
  writeReg(0x1B, 0x00);
  writeReg(0x1C, 0x00);
  delay(150);

  Serial.printf("IMU WHO_AM_I=0x%02X | Calibrando giroscopio (mantener inmóvil)...\n", who);
  int16_t v[7];
  int samples = 0;
  while (samples < 300) {
    if (readImuRaw(v)) {
      biasGx += v[4] / 131.0f;
      biasGy += v[5] / 131.0f;
      samples++;
    }
    delay(4);
  }
  biasGx /= samples;
  biasGy /= samples;
  prevUs = micros();
  Serial.println("Listo. Abre Serial Plotter a 115200 baudios.");
}

void loop() {
  int16_t v[7];
  if (!readImuRaw(v)) {
    delay(10);
    return;
  }
  uint32_t nowUs = micros();
  float dt = (nowUs - prevUs) * 1e-6f;
  prevUs = nowUs;

  float ax = float(v[0]), ay = float(v[1]), az = float(v[2]);
  float gx = (v[4] / 131.0f) - biasGx;
  float gy = (v[5] / 131.0f) - biasGy;

  float rollAcc  = atan2f(ay, az) * 180.0f / PI;
  float pitchAcc = atan2f(-ax, sqrtf(ay * ay + az * az)) * 180.0f / PI;

  if (dt <= 0.0f || dt > 0.05f) {
    roll = rollAcc;
    pitch = pitchAcc;
  } else {
    // Filtro complementario con constante de tiempo tau = 0.45 s
    const float tau = 0.45f;
    float alpha = tau / (tau + dt);
    roll  = alpha * (roll + gx * dt) + (1.0f - alpha) * rollAcc;
    pitch = alpha * (pitch + gy * dt) + (1.0f - alpha) * pitchAcc;
  }

  // Señal PD ilustrativa (en microsegundos de servo) para verificar signo de corrección en banco
  int corrPitchUs = constrain(1500 - int(6.0f * pitch + 0.8f * gy), 1300, 1700);
  int corrRollUs  = constrain(1500 - int(6.0f * roll  + 0.8f * gx), 1300, 1700);

  Serial.printf("roll:%.2f,pitch:%.2f,servoElevUs:%d,servoAilUs:%d\n",
                roll, pitch, corrPitchUs, corrRollUs);
  delay(10); // ~100 Hz
}
