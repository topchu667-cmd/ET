import { StarterTemplate } from '../types/circuit';

export const STARTER_TEMPLATES: StarterTemplate[] = [
  {
    id: 'blink-led',
    name: 'Blink LED',
    subtitle: 'Digital output toggling Pin 13 through a 220Ω resistor on a breadboard.',
    difficulty: 'Beginner',
    componentsList: ['Arduino Uno', 'Breadboard', '220Ω Resistor', 'Red LED'],
    project: {
      name: 'Blink LED',
      code: `// Blink LED on Digital Pin 13
const int LED_PIN = 13;
const int BLINK_DELAY = 600;

void setup() {
  pinMode(LED_PIN, OUTPUT);
  Serial.begin(9600);
  Serial.println("Blink LED simulation ready");
}

void loop() {
  digitalWrite(LED_PIN, HIGH);
  Serial.println("LED ON (Pin 13 HIGH)");
  delay(BLINK_DELAY);

  digitalWrite(LED_PIN, LOW);
  Serial.println("LED OFF (Pin 13 LOW)");
  delay(BLINK_DELAY);
}`,
      components: [
        {
          id: 'uno-1',
          type: 'arduino-uno',
          x: 90,
          y: 135,
          rotation: 0,
          props: {},
        },
        {
          id: 'bb-1',
          type: 'breadboard',
          x: 435,
          y: 105,
          rotation: 0,
          props: {},
        },
        {
          id: 'res-1',
          type: 'resistor',
          x: 465,
          y: 180,
          rotation: 0,
          props: { resistance: 220 },
        },
        {
          id: 'led-1',
          type: 'led',
          x: 495,
          y: 150,
          rotation: 0,
          props: { color: 'red' },
        },
      ],
      wires: [
        {
          id: 'w-blink-1',
          fromCompId: 'uno-1',
          fromPinId: 'D13',
          toCompId: 'bb-1',
          toPinId: 'a2',
          color: '#F59E0B',
        },
        {
          id: 'w-blink-2',
          fromCompId: 'uno-1',
          fromPinId: 'GND_TOP',
          toCompId: 'bb-1',
          toPinId: 'a5',
          color: '#06B6D4',
        },
      ],
    },
  },

  {
    id: 'servo-knob',
    name: 'Servo Knob Control',
    subtitle: 'Read analog potentiometer (A0) to sweep a Micro Servo horn from 0° to 180°.',
    difficulty: 'Intermediate',
    componentsList: ['Arduino Uno', 'Breadboard', 'Potentiometer', 'Micro Servo'],
    project: {
      name: 'Servo Knob Control',
      code: `#include <Servo.h>

Servo myServo;
const int POT_PIN = A0;
const int SERVO_PIN = 9;

void setup() {
  myServo.attach(SERVO_PIN);
  Serial.begin(9600);
  Serial.println("Rotate potentiometer dial to sweep servo");
}

void loop() {
  int raw = analogRead(POT_PIN);
  int angle = map(raw, 0, 1023, 0, 180);
  myServo.write(angle);

  Serial.print("Analog A0: ");
  Serial.print(raw);
  Serial.print("  ->  Servo Angle: ");
  Serial.print(angle);
  Serial.println(" deg");
  delay(80);
}`,
      components: [
        {
          id: 'uno-2',
          type: 'arduino-uno',
          x: 75,
          y: 135,
          rotation: 0,
          props: {},
        },
        {
          id: 'bb-2',
          type: 'breadboard',
          x: 420,
          y: 120,
          rotation: 0,
          props: {},
        },
        {
          id: 'pot-2',
          type: 'potentiometer',
          x: 465,
          y: 150,
          rotation: 0,
          props: { value: 512, resistance: 10000 },
        },
        {
          id: 'srv-2',
          type: 'servo',
          x: 615,
          y: 45,
          rotation: 0,
          props: {},
        },
      ],
      wires: [
        {
          id: 'w-srv-1',
          fromCompId: 'uno-2',
          fromPinId: '5V',
          toCompId: 'bb-2',
          toPinId: 'bot_pos_4',
          color: '#EF4444',
        },
        {
          id: 'w-srv-2',
          fromCompId: 'uno-2',
          fromPinId: 'GND_1',
          toCompId: 'bb-2',
          toPinId: 'bot_neg_6',
          color: '#CBD5E1',
        },
        {
          id: 'w-srv-3',
          fromCompId: 'bb-2',
          fromPinId: 'bot_pos_4',
          toCompId: 'bb-2',
          toPinId: 'e4',
          color: '#EF4444',
        },
        {
          id: 'w-srv-4',
          fromCompId: 'bb-2',
          fromPinId: 'bot_neg_6',
          toCompId: 'bb-2',
          toPinId: 'e6',
          color: '#CBD5E1',
        },
        {
          id: 'w-srv-5',
          fromCompId: 'bb-2',
          fromPinId: 'e5',
          toCompId: 'uno-2',
          toPinId: 'A0',
          color: '#10B981',
        },
        {
          id: 'w-srv-6',
          fromCompId: 'bb-2',
          fromPinId: 'bot_pos_12',
          toCompId: 'srv-2',
          toPinId: 'VCC',
          color: '#EF4444',
        },
        {
          id: 'w-srv-7',
          fromCompId: 'bb-2',
          fromPinId: 'bot_neg_14',
          toCompId: 'srv-2',
          toPinId: 'GND',
          color: '#CBD5E1',
        },
        {
          id: 'w-srv-8',
          fromCompId: 'uno-2',
          fromPinId: 'D9',
          toCompId: 'srv-2',
          toPinId: 'SIG',
          color: '#06B6D4',
        },
      ],
    },
  },

  {
    id: 'button-buzzer',
    name: 'Button Buzzer',
    subtitle: 'Tactile pushbutton triggers an active tone on a Passive Buzzer and Green LED.',
    difficulty: 'Beginner',
    componentsList: ['Arduino Uno', 'Breadboard', 'Pushbutton', 'Passive Buzzer', 'Green LED'],
    project: {
      name: 'Button Buzzer',
      code: `// Press and hold the Pushbutton on canvas to sound the Buzzer
const int BTN_PIN = 2;
const int BUZZER_PIN = 8;
const int LED_PIN = 12;

void setup() {
  pinMode(BTN_PIN, INPUT_PULLUP);
  pinMode(BUZZER_PIN, OUTPUT);
  pinMode(LED_PIN, OUTPUT);
  Serial.begin(9600);
  Serial.println("Press pushbutton on canvas to trigger buzzer");
}

void loop() {
  int pressed = (digitalRead(BTN_PIN) == LOW);

  if (pressed) {
    digitalWrite(LED_PIN, HIGH);
    tone(BUZZER_PIN, 523);
    Serial.println("Button PRESSED -> Tone 523 Hz");
    delay(120);
    tone(BUZZER_PIN, 659);
    delay(120);
  } else {
    digitalWrite(LED_PIN, LOW);
    noTone(BUZZER_PIN);
    delay(40);
  }
}`,
      components: [
        {
          id: 'uno-3',
          type: 'arduino-uno',
          x: 75,
          y: 135,
          rotation: 0,
          props: {},
        },
        {
          id: 'bb-3',
          type: 'breadboard',
          x: 420,
          y: 105,
          rotation: 0,
          props: {},
        },
        {
          id: 'btn-3',
          type: 'pushbutton',
          x: 465,
          y: 210,
          rotation: 0,
          props: { pressed: false },
        },
        {
          id: 'buz-3',
          type: 'buzzer',
          x: 615,
          y: 120,
          rotation: 0,
          props: {},
        },
        {
          id: 'res-3',
          type: 'resistor',
          x: 540,
          y: 165,
          rotation: 0,
          props: { resistance: 220 },
        },
        {
          id: 'led-3',
          type: 'led',
          x: 570,
          y: 135,
          rotation: 0,
          props: { color: 'green' },
        },
      ],
      wires: [
        {
          id: 'w-bb-1',
          fromCompId: 'uno-3',
          fromPinId: 'D2',
          toCompId: 'bb-3',
          toPinId: 'a4',
          color: '#06B6D4',
        },
        {
          id: 'w-bb-2',
          fromCompId: 'uno-3',
          fromPinId: 'GND_TOP',
          toCompId: 'bb-3',
          toPinId: 'top_neg_1',
          color: '#CBD5E1',
        },
        {
          id: 'w-bb-3',
          fromCompId: 'bb-3',
          fromPinId: 'top_neg_6',
          toCompId: 'bb-3',
          toPinId: 'j6',
          color: '#CBD5E1',
        },
        {
          id: 'w-bb-4',
          fromCompId: 'uno-3',
          fromPinId: 'D8',
          toCompId: 'bb-3',
          toPinId: 'b16',
          color: '#F59E0B',
        },
        {
          id: 'w-bb-5',
          fromCompId: 'bb-3',
          fromPinId: 'top_neg_14',
          toCompId: 'bb-3',
          toPinId: 'b14',
          color: '#CBD5E1',
        },
        {
          id: 'w-bb-6',
          fromCompId: 'uno-3',
          fromPinId: 'D12',
          toCompId: 'bb-3',
          toPinId: 'a8',
          color: '#10B981',
        },
        {
          id: 'w-bb-7',
          fromCompId: 'bb-3',
          fromPinId: 'top_neg_11',
          toCompId: 'bb-3',
          toPinId: 'a11',
          color: '#CBD5E1',
        },
      ],
    },
  },
];
