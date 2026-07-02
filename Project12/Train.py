import random
import copy
import sys, os

input = [0] * 50

layer1 = [0] * 16
layer2 = [0] * 32
layer3 = [0] * 16

output = [0] * 50

layers = [input, layer1, layer2, layer3, output]

weights = []
bias = []
data = []

read = os.path.join(os.path.dirname(__file__), "data.txt")
write = os.path.join(os.path.dirname(__file__), "weights.txt")
with open(read, "r") as file:
    for line in file:
        data.append(line)

for i in range(len(data)):
    data[i] = [float(j) for j in data[i].split()]

max = max(abs(j) for i in data for j in i)
for i in range(len(data)):
    for j in range(len(data[i])):
        data[i][j] /= max

learningrate = .01

def randomize():
    for i in range(len(layers) - 1):
        weighty = []
        
        for j in range(len(layers[i + 1])):
            weightier = []

            for k in range(len(layers[i])):
                weightier.append(random.random() - .5)
            
            weighty.append(weightier)
        
        weights.append(weighty)

    for i in range(len(weights)):
        biased = [0] * len(weights[i])
        bias.append(biased)
    return

def train(iterations):
    group = 20

    for i in range(iterations):

        gradient = copy.deepcopy(weights)
        for j in range(len(gradient)):
            for k in range(len(gradient[j])):
                gradient[j][k][:] = [0] * len(gradient[j][k])
        
        blame = copy.deepcopy(layers)

        biased = copy.deepcopy(bias)
        for j in range(len(bias)):
            biased[j][:] = [0] * len(bias[j])

        for k in range(group):
            layers[0] = data[2 * (k + group * i)]
            answer = data[2 * (k + group * i) + 1]

            guess = test()

            for j in range(len(blame[len(blame) - 1])):
                blame[len(blame) - 1][j] = 0 if layers[len(blame) - 1][j] == 0 else 2 * (guess[j] - answer[j])

            for j in range(1, len(blame) - 1):
                for k in range(len(blame[len(blame) - j - 1])):
                    blame[len(blame) - j - 1][k] = 0
                    for l in range(len(layers[len(blame) - j])):
                        blame[len(blame) - j - 1][k] += 0 if layers[len(blame) - 1 - j][k] == 0 else weights[len(blame) - j - 1][l][k] * blame[len(blame) - j][l]

            for j in range(len(gradient)):
                for k in range(len(gradient[j])):
                    for l in range(len(gradient[j][k])):
                        gradient[j][k][l] += blame[j + 1][k] * layers[j][l]

            for j in range(len(biased)):
                for k in range(len(biased[j])):
                    biased[j][k] += blame[j + 1][k]

        for j in range(len(weights)):
            for k in range(len(weights[j])):
                for l in range(len(weights[j][k])):
                    weights[j][k][l] -= gradient[j][k][l] * learningrate / group

        for j in range(len(bias)):
            for k in range(len(bias[j])):
                bias[j][k] -= biased[j][k] * learningrate / group
    return

def activate(value):
    if value > 0:
        return value
    return 0

def test():
    for i in range(len(layers) - 1):

        for j in range(len(layers[i + 1])):
            sum = 0

            for k in range(len(layers[i])):
                sum += weights[i][j][k] * layers[i][k]

            sum += bias[i][j]

            layers[i + 1][j] = sum if i == len(layers) - 2 else activate(sum)

    return layers[len(layers) - 1]


def output():
    with open(write, "w") as file:
        for i in range(len(bias)):
            for j in range(len(bias[i])):
                file.write(str(bias[i][j]) + " ")   
            file.write("\n")

        file.write("weights \n")

        for i in range(len(weights)):
            for j in range(len(weights[i])):
                for k in range(len(weights[i][j])):
                    file.write(str(weights[i][j][k]) + " ")
                file.write("\n")
            file.write("| \n")

randomize()
train(1000)
output()