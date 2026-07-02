import random
import sys, os
sys.path.append(os.path.join(os.path.dirname(__file__), "..", "DSP"))
import trig
import signals

write = os.path.join(os.path.dirname(__file__), "data.txt")

Dirty = []
Clean = []

Length = 100
complexity = 5

def GetData(Points):

   for i in range(Points):

      Data = [0] * Length
      characteristics = []
      graphs = []

      for j in range(complexity):
         graphs.append(random.randint(0, 2))

         amplitude = random.random()
         frequency = random.random() * 50
         phase = random.random() * 25
         
         characteristics.append([amplitude, frequency, phase])
      for k in range(Length):
         for j in range(complexity):
            if graphs[j] == 1:
               Data[k] += (trig.sine(k, characteristics[j][1], Length, characteristics[j][2], characteristics[j][0]))

            elif graphs[j] == 2:
               Data[k] += (trig.cosine(k, characteristics[j][1], Length, characteristics[j][2], characteristics[j][0]))

      Dirty.append(Data[:])
      Clean.append(Data[:])

   for i in range(len(Dirty)):
      Dirty[i] = signals.fft(
         signals.noise(Dirty[i],
         random.random() * 10,
         seed = random.randint(100,100000),
         a = random.randint(100,1000000),
         c = random.randint(100,1000000),
         m = random.randint(100,1000000)
         ))[0]
      Clean[i] = signals.fft(Clean[i])[0]

def output():
   with open(write, "w") as file:
      for i in range(len(Dirty)):

         for j in range(int(Length / 2)):
            file.write(str(Dirty[i][j]) + " ")   
         file.write("\n")

         for j in range(int(Length / 2)):
            file.write(str(Clean[i][j]) + " ")
         file.write("\n")

GetData(25000)
output()