// Flocking simulation using Craig Reynolds's three steering behaviors:
// Separation (avoid crowding), Alignment (match neighbors' direction), Cohesion (move toward neighbors).

// canvas dimensions
let width = 1500;
let height = 1000;

let fishschool; // holds the School object that manages all fish

//-------------------------------------------SETUP--------------------------------------------------
// runs once at the start, initializes canvas and creates the school of fish
function setup() {
  createCanvas(width, height);
  fishschool = new School(80); // create 80 fish
}

//-------------------------------------------DRAW--------------------------------------------------
// runs every frame, clears the background and updates the school
function draw() {
  background(20, 100, 200); // blue background
  fishschool.run(); // update and draw all fish
}

//-------------------------------------------CLASSES--------------------------------------------

// represents a single fish with position, velocity, and flocking behavior
class Fish {
  constructor(x, y) {
    this.position     = createVector(x, y);                      // fish's position on the canvas
    this.velocity     = p5.Vector.random2D().mult(random(1, 3)); // random starting direction and speed
    this.acceleration = createVector(0, 0);                      // starts with no acceleration

    this.size     = 10;   // size of the drawn triangle (fish)
    this.maxSpeed =  3;   // maximum movement speed in pixels per frame
    this.maxForce = 0.08; // maximum steering force (controls how sharply fish can turn)

    // how far each fish can "see" for each behavior. Fish within this range..: 
    this.separationRadius = 35;  // are avoided
    this.alignmentRadius  = 75;  // influence heading
    this.cohesionRadius   = 100; // attract this fish
  }

  //-------------------------------------------PHYSICS--------------------------------------------------

  // applies accumulated acceleration to velocity, then moves the fish
  update() {
    this.velocity.add(this.acceleration); // 1. acceleration changes speed 
    this.velocity.limit(this.maxSpeed);   // 2. speed can't exceed maxSpeed
    this.position.add(this.velocity);     // 3. speed moves position
    this.acceleration.mult(0);            // 4. reset acceleration to next frame
  }

  // adds a force vector to this fish's acceleration
  applyForce(force) {
    this.acceleration.add(force);
  }

  // Reynolds steering formula: desired direction minus current velocity, clamped to maxForce
  // this makes turns feel gradual and natural rather than instant
  steer(desired) {
    desired.setMag(this.maxSpeed);                    // scale desired to full speed
    let force = p5.Vector.sub(desired, this.velocity); // steer = desired - current velocity
    force.limit(this.maxForce);                        // limit so turns aren't instant
    return force;
  }

  //-------------------------------------------BEHAVIORS--------------------------------------------------

  // SEPARATION: steer away from fish that are too close, preventing crowding
  separate(fishes) {
    let sum   = createVector(0, 0);
    let count = 0;

    for (let other of fishes) {
      let d = p5.Vector.dist(this.position, other.position);
      if (other !== this && d < this.separationRadius) {
        let away = p5.Vector.sub(this.position, other.position); // vector pointing away from neighbor
        away.normalize();
        away.div(d); // closer fish push harder
        sum.add(away);
        count++;
      }
    }

    if (count > 0) {
      sum.div(count); // average of all away-vectors
      return this.steer(sum);
    }
    return createVector(0, 0); // no nearby fish, no force
  }

  // ALIGNMENT: steer to match the average velocity (direction + speed) of nearby fish
  align(fishes) {
    let sum   = createVector(0, 0);
    let count = 0;

    for (let other of fishes) {
      let d = p5.Vector.dist(this.position, other.position);
      if (other !== this && d < this.alignmentRadius) {
        sum.add(other.velocity); // accumulate neighbors' velocity vectors
        count++;
      }
    }

    if (count > 0) {
      sum.div(count); // average velocity of neighbors
      return this.steer(sum); // steer toward that shared direction
    }
    return createVector(0, 0); // no nearby fish, no force
  }

  // COHESION: steer toward the average position of nearby fish, keeping the school together
  cohere(fishes) {
    let sum   = createVector(0, 0);
    let count = 0;

    for (let other of fishes) {
      let d = p5.Vector.dist(this.position, other.position);
      if (other !== this && d < this.cohesionRadius) {
        sum.add(other.position); // accumulate neighbors' positions
        count++;
      }
    }

    if (count > 0) {
      sum.div(count);                                   // average position = center of local group
      let desired = p5.Vector.sub(sum, this.position);  // vector pointing toward that center
      return this.steer(desired);
    }
    return createVector(0, 0); // no nearby fish, no force
  }

  // calculates and applies all three behaviors each frame
  applyBehaviors(fishes) {
    let sep = this.separate(fishes);
    let ali = this.align(fishes);
    let coh = this.cohere(fishes);

    // weights control how strongly each behavior influences movement
    // separation is strongest to prevent fish from overlapping
    sep.mult(1.8);
    ali.mult(1.0);
    coh.mult(0.9);

    this.applyForce(sep);
    this.applyForce(ali);
    this.applyForce(coh);
  }

  //-------------------------------------------WRAP EDGES--------------------------------------------------

  // moves fish to the opposite side of the canvas when they go off the edge
  wrapEdges() {
    if (this.position.x > W + this.size) this.position.x = -this.size;       // gone right, reappear left
    if (this.position.x < -this.size)    this.position.x =  W + this.size;   // gone left, reappear right
    if (this.position.y > H + this.size) this.position.y = -this.size;       // gone bottom, reappear top
    if (this.position.y < -this.size)    this.position.y =  H + this.size;   // gone top, reappear bottom
  }

  //-------------------------------------------DRAW--------------------------------------------------

  // draws the fish as a triangle pointing in the direction of its velocity
  draw() {
    let angle = this.velocity.heading(); // angle of the velocity vector in radians
    fill("orange");
    noStroke();
    push(); // save drawing state so transformations don't affect other fish
    translate(this.position.x, this.position.y); // move origin to fish's position
    rotate(angle); // rotate so the triangle nose points in the direction of movement
    triangle(
       this.size,          0,      // nose of the fish
      -this.size, -this.size / 2,  // top of tail
      -this.size,  this.size / 2   // bottom of tail
    );
    pop(); // restore drawing state
  }
}

//-------------------------------------------SCHOOL CLASS--------------------------------------------------

// manages a collection of Fish objects and runs the simulation
class School {
  constructor(amount) {
    this.fishes = [];
    for (let i = 0; i < amount; i++) {
      this.fishes.push(new Fish(random(W), random(H))); // spawn fish at random positions
    }
  }

  // called every frame: applies behaviors, updates positions, wraps edges, and draws all fish
  run() {
    for (let fish of this.fishes) {
      fish.applyBehaviors(this.fishes); // calculate steering forces based on neighbors
      fish.update();                    // apply forces and move
      fish.wrapEdges();                 // wrap around canvas edges if needed
      fish.draw();                      // render the fish
    }
  }
}